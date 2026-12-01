import { getAuthenticatedAdmin } from "@/src/lib/auth/session";
import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import { calculateOrderCommission } from "@/src/lib/utils";
import type { WithdrawalOverview } from "@/src/types";
import { selectAll } from "@/src/lib/supabase/selectAll";

const INACTIVE_DAYS = 30;

export interface AdminOverviewData {
  month: {
    activeAffiliates: number;
    totalAffiliates: number;
    revenue: number;
    commission: number;
    sales: number;
    avgTicket: number;
    programCostPct: number;
  };
  payable: {
    available: number; // saldo que os afiliados podem sacar agora
    pendingWithdrawals: number; // saques pedidos e ainda não pagos
    pendingCount: number;
  };
  topAffiliates: { id: string; name: string; sales: number; revenue: number; commission: number }[];
  inactiveAffiliates: { id: string; name: string; lastSaleAt: string | null }[];
}

/** GET /api/admin/overview: indicadores da operação do programa (mês atual, horário de Brasília). */
export async function GET() {
  const { data: admin, error: adminError } = await getAuthenticatedAdmin();
  if (adminError || !admin) {
    const status = adminError === "Forbidden: admin access required" ? 403 : 401;
    return Response.json({ error: adminError ?? "Unauthorized" }, { status });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const [affiliatesRes, ordersRes, withdrawalsRes] = await Promise.all([
      supabase.from("affiliates").select("id, name, commission_rate"),
      selectAll((from, to) =>
        supabase
          .from("orders")
          .select("affiliate_id, total_amount, shipping_cost, created_at")
          .eq("financial_status", "paid")
          .not("affiliate_id", "is", null)
          .order("id")
          .range(from, to)
      ),
      supabase.from("withdrawals").select("amount").eq("status", "requested"),
    ]);
    const failed = affiliatesRes.error?.message ?? ordersRes.error ?? withdrawalsRes.error?.message;
    if (failed) return Response.json({ error: failed }, { status: 500 });

    const affiliates = affiliatesRes.data ?? [];
    const orders = ordersRes.data ?? [];
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1); // TZ do servidor = America/Sao_Paulo
    const inactiveSince = now.getTime() - INACTIVE_DAYS * 86_400_000;

    const perAffiliate = new Map<string, { sales: number; revenue: number; commission: number; lastSale: number }>();
    for (const aff of affiliates) perAffiliate.set(aff.id, { sales: 0, revenue: 0, commission: 0, lastSale: 0 });
    const rateOf = new Map(affiliates.map((a) => [a.id, Number(a.commission_rate ?? 0)]));

    for (const order of orders) {
      const stats = order.affiliate_id ? perAffiliate.get(order.affiliate_id) : undefined;
      if (!stats) continue;
      const createdAt = new Date(order.created_at).getTime();
      stats.lastSale = Math.max(stats.lastSale, createdAt);
      if (createdAt < monthStart.getTime()) continue;
      stats.sales += 1;
      stats.revenue += order.total_amount - (order.shipping_cost ?? 0);
      stats.commission += calculateOrderCommission(order, rateOf.get(order.affiliate_id as string) ?? 0);
    }

    const rows = affiliates.map((a) => ({ id: a.id, name: a.name, ...perAffiliate.get(a.id)! }));
    const sales = rows.reduce((s, r) => s + r.sales, 0);
    const revenue = rows.reduce((s, r) => s + r.revenue, 0);
    const commission = rows.reduce((s, r) => s + r.commission, 0);

    // shortcut: 1 RPC por afiliado (poucos afiliados hoje); com centenas, trocar por uma RPC agregada no banco.
    const overviews = await Promise.all(
      affiliates.map((a) => supabase.rpc("get_withdrawal_overview", { p_affiliate_id: a.id }))
    );
    const available = overviews.reduce((sum, r) => sum + Math.max((r.data as WithdrawalOverview | null)?.available ?? 0, 0), 0);
    const pending = withdrawalsRes.data ?? [];

    const round = (v: number) => Math.round(v * 100) / 100;
    const data: AdminOverviewData = {
      month: {
        activeAffiliates: rows.filter((r) => r.sales > 0).length,
        totalAffiliates: affiliates.length,
        revenue: round(revenue),
        commission: round(commission),
        sales,
        avgTicket: sales ? round(revenue / sales) : 0,
        programCostPct: revenue ? round((commission / revenue) * 100) : 0,
      },
      payable: {
        available: round(available),
        pendingWithdrawals: round(pending.reduce((s, w) => s + Number(w.amount), 0)),
        pendingCount: pending.length,
      },
      // Todos que venderam no mês; a tela ordena por comissão ou vendas e mostra os 5 primeiros.
      topAffiliates: rows
        .filter((r) => r.sales > 0)
        .map((r) => ({ id: r.id, name: r.name, sales: r.sales, revenue: round(r.revenue), commission: round(r.commission) })),
      inactiveAffiliates: rows
        .filter((r) => r.lastSale < inactiveSince)
        .sort((a, b) => a.lastSale - b.lastSale)
        .map((r) => ({ id: r.id, name: r.name, lastSaleAt: r.lastSale ? new Date(r.lastSale).toISOString() : null })),
    };

    return Response.json({ data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro interno do servidor";
    return Response.json({ error: message }, { status: 500 });
  }
}

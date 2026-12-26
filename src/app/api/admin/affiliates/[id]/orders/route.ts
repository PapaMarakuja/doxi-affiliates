import { getAuthenticatedAdmin } from "@/src/lib/auth/session";
import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import { getAffiliateDataStartDate, getOrderItemName } from "@/src/lib/utils";
import { CommissionRepository } from "@/src/repositories/commission.repository";
import type { OrderWithItems } from "@/src/types/orders";

import { NextRequest } from "next/server";
import { selectAll } from "@/src/lib/supabase/selectAll";
import { CashbackRepository } from "@/src/repositories/cashback.repository";
import { NO_CASHBACK } from "@/src/lib/cashback";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { data: admin, error: adminError } = await getAuthenticatedAdmin();
  if (adminError || !admin) {
    const status = adminError === "Forbidden: admin access required" ? 403 : 401;
    return Response.json({ error: adminError ?? "Unauthorized" }, { status });
  }

  const { id: affiliateId } = await params;

  try {
    const supabase = await createSupabaseServerClient();

    const { data: affiliate } = await supabase
      .from("affiliates")
      .select("commission_rate, created_at")
      .eq("id", affiliateId)
      .single();

    if (!affiliate) {
      return Response.json({ error: "Afiliado não encontrado" }, { status: 404 });
    }

    const rate = affiliate.commission_rate ?? 0;
    const registrationStart = getAffiliateDataStartDate(affiliate.created_at) || new Date(0).toISOString();

    // Aceita filtros opcionais de período via query string
    const searchParams = request.nextUrl.searchParams;
    const fromParam = searchParams.get("from");  // início do período (ISO string)
    const toParam = searchParams.get("to");      // fim do período (ISO string)

    // Se `from` foi fornecido, usa esse início; caso contrário usa início do cadastro
    const startDate = fromParam ?? registrationStart;
    // period_start que será devolvido ao cliente para exibir na modal
    const periodStart = startDate;

    const { data: orders, error } = await selectAll((from, to) => {
      let query = supabase
        .from("orders")
        .select(`
          id,
          external_order_id,
          created_at,
          financial_status,
          total_amount,
          total_discounts,
          shipping_cost,
          coupon_code,
          order_items (
            product_name,
            variant_label,
            products ( name ),
            quantity,
            unit_price
          )
      `)
        .eq("affiliate_id", affiliateId)
        .eq("financial_status", "paid")
        .gte("created_at", startDate);

      if (toParam) query = query.lte("created_at", toParam);
      return query.order("created_at", { ascending: false }).order("id").range(from, to);
    });

    if (error) throw new Error(error);

    const [cashback, commissions] = await Promise.all([
      new CashbackRepository().getByOrders((orders || []).map((o) => o.external_order_id)),
      new CommissionRepository().getCommissions(affiliateId),
    ]);
    const commissionByOrder = new Map(commissions.map((c) => [c.order_id, c]));

    // Without generated DB types, supabase-js types the many-to-one `products` embed as an array (it is an object at runtime).
    const result = ((orders || []) as unknown as OrderWithItems[]).map((o) => {
      const commission = commissionByOrder.get(o.id)?.commission ?? 0;
      const bcc = o.total_amount - (o.shipping_cost || 0);

      const items = o.order_items || [];

      // Sum of all item prices that have unit_price — used as distribution base
      // so that item commissions always sum to the order commission
      const itemsPriceSum = items.reduce((acc, item) =>
        item.unit_price != null ? acc + item.unit_price * item.quantity : acc, 0
      );

      return {
        id: o.id,
        external_order_id: o.external_order_id,
        created_at: o.created_at,
        financial_status: o.financial_status,
        total_amount: o.total_amount,
        total_discounts: o.total_discounts,
        shipping_cost: o.shipping_cost,
        coupon_code: o.coupon_code,
        cashback: cashback.get(String(o.external_order_id)) ?? NO_CASHBACK,
        bcc,
        commission: parseFloat(commission.toFixed(2)),
        rate: commissionByOrder.get(o.id)?.rate ?? 0,
        items: items.map((item) => {
          // Distribute the order commission proportionally by item price share
          // item_commission = (item_total / items_price_sum) * order_commission
          let itemCommission: number | null = null;
          if (item.unit_price != null && itemsPriceSum > 0 && commission > 0) {
            const itemTotal = item.unit_price * item.quantity;
            itemCommission = parseFloat(((itemTotal / itemsPriceSum) * commission).toFixed(2));
          }
          return {
            product_name: getOrderItemName(item),
            quantity: item.quantity,
            unit_price: item.unit_price ?? null,
            item_commission: itemCommission,
          };
        }),
      };
    });

    return Response.json({
      data: {
        orders: result,
        commission_rate: rate,
        period_start: periodStart,
      },
    });
  } catch (err) {
    console.error("GET /api/admin/affiliates/[id]/orders error:", err);
    return Response.json({ error: err instanceof Error ? err.message : "Erro interno do servidor" }, { status: 500 });
  }
}

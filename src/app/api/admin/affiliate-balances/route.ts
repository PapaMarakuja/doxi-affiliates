import { getAuthenticatedAdmin } from "@/src/lib/auth/session";
import { getAffiliateBalance, type AffiliateBalance } from "@/src/lib/affiliateBalance";
import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import { OrderSyncRepository } from "@/src/repositories/orderSync.repository";
import type { WithdrawalOverview } from "@/src/types";

/** GET /api/admin/affiliate-balances: quanto cada afiliado ganhou, já recebeu e ainda tem a receber. */
export async function GET() {
  const { data: admin, error: adminError } = await getAuthenticatedAdmin();
  if (adminError || !admin) {
    const status = adminError === "Forbidden: admin access required" ? 403 : 401;
    return Response.json({ error: adminError ?? "Unauthorized" }, { status });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const [affiliates, rewards, payments] = await Promise.all([
      supabase.from("affiliates").select("id, name"),
      supabase
        .from("affiliate_achievements")
        .select("affiliate_id, achievement_definitions!inner(reward_value)")
        .eq("achievement_definitions.reward_type", "coupon"),
      new OrderSyncRepository().getPaidPayments(),
    ]);
    const failed = affiliates.error ?? rewards.error;
    if (failed) return Response.json({ error: failed.message }, { status: 500 });

    const paid = [...payments.withdrawals, ...payments.legacy];
    // shortcut: 1 RPC por afiliado (poucos afiliados hoje); com centenas, trocar por uma RPC agregada no banco.
    const balances = await Promise.all(
      (affiliates.data ?? []).map(async (affiliate): Promise<AffiliateBalance> => {
        const { data, error } = await supabase.rpc("get_withdrawal_overview", { p_affiliate_id: affiliate.id });
        if (error) throw new Error(`Saldo de ${affiliate.name}: ${error.message}`);
        return getAffiliateBalance(affiliate, data as WithdrawalOverview, {
          paid: paid.filter((p) => p.affiliate_id === affiliate.id).reduce((sum, p) => sum + Number(p.amount), 0),
          rewardCoupons: (rewards.data ?? [])
            .filter((r) => r.affiliate_id === affiliate.id)
            // O supabase-js tipa a relação como lista; em execução é um objeto só. flat() aceita os dois.
            .reduce((sum, r) => sum + Number([r.achievement_definitions].flat()[0]?.reward_value ?? 0), 0),
        });
      })
    );
    return Response.json({ data: balances.sort((a, b) => b.pending - a.pending || b.paid - a.paid) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro interno do servidor";
    return Response.json({ error: message }, { status: 500 });
  }
}

import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import { selectAll } from "@/src/lib/supabase/selectAll";
import { getAffiliateBalance, type AffiliateBalance } from "@/src/lib/commission";
import { todayLocal } from "@/src/lib/utils";
import type { AffiliateCommissionRate, CommissionRateChange, OrderCommission, WithdrawalOverview } from "@/src/types";

interface Payment {
  affiliate_id: string | null;
  amount: number;
}

/**
 * Fonte única da comissão. O valor de cada venda e o saldo saem do banco (get_commissions e
 * get_withdrawal_overview, a mesma conta do saque): nenhuma tela calcula porcentagem por conta própria.
 * Tudo aqui falha em vez de devolver vazio, que apareceria como "R$ 0,00".
 */
export class CommissionRepository {
  /** Vendas que contam comissão. Sem `affiliateId`, as de todos (só admin). */
  async getCommissions(affiliateId?: string): Promise<OrderCommission[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await selectAll<OrderCommission>((from, to) =>
      supabase.rpc("get_commissions", { p_affiliate_id: affiliateId ?? null }).order("order_id").range(from, to)
    );
    if (error) throw new Error(`Falha ao buscar comissões: ${error}`);
    return data;
  }

  /** Ganho, pago e pendente de cada afiliado. Sem `affiliateId`, de todos (só admin). */
  async getBalances(affiliateId?: string): Promise<AffiliateBalance[]> {
    const supabase = await createSupabaseServerClient();
    let affiliatesQuery = supabase.from("affiliates").select("id, name");
    let rewardsQuery = supabase
      .from("affiliate_achievements")
      .select("affiliate_id, achievement_definitions!inner(reward_value)")
      .eq("achievement_definitions.reward_type", "coupon");
    if (affiliateId) {
      affiliatesQuery = affiliatesQuery.eq("id", affiliateId);
      rewardsQuery = rewardsQuery.eq("affiliate_id", affiliateId);
    }
    const [affiliates, rewards, payments] = await Promise.all([affiliatesQuery, rewardsQuery, this.getPayments(affiliateId)]);
    const failed = affiliates.error ?? rewards.error;
    if (failed) throw new Error(`Falha ao buscar saldos: ${failed.message}`);

    // shortcut: 1 RPC por afiliado (poucos afiliados hoje); com centenas, trocar por uma RPC agregada no banco.
    return Promise.all(
      (affiliates.data ?? []).map(async (affiliate) => {
        const { data, error } = await supabase.rpc("get_withdrawal_overview", { p_affiliate_id: affiliate.id });
        if (error) throw new Error(`Saldo de ${affiliate.name}: ${error.message}`);
        return getAffiliateBalance(affiliate, data as WithdrawalOverview, {
          paid: payments.filter((p) => p.affiliate_id === affiliate.id).reduce((sum, p) => sum + Number(p.amount), 0),
          rewardCoupons: (rewards.data ?? [])
            .filter((r) => r.affiliate_id === affiliate.id)
            // O supabase-js tipa a relação como lista; em execução é um objeto só. flat() aceita os dois.
            .reduce((sum, r) => sum + Number([r.achievement_definitions].flat()[0]?.reward_value ?? 0), 0),
        });
      })
    );
  }

  /** Muda a % a partir de um dia (YYYY-MM-DD). Com `preview`, só calcula o efeito e não grava. */
  async setRate(affiliateId: string, rate: number, startsOn: string, preview: boolean): Promise<CommissionRateChange> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("set_commission_rate", {
      p_affiliate_id: affiliateId, p_rate: rate, p_starts_on: startsOn, p_preview: preview,
    });
    if (error) throw new Error(error.message);
    return data as CommissionRateChange;
  }

  /** Próxima mudança de % já marcada, se houver (só admin). */
  async getNextRate(affiliateId: string, currentRate: number): Promise<Pick<AffiliateCommissionRate, "starts_on" | "rate"> | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("affiliate_commission_rates")
      .select("starts_on, rate")
      .eq("affiliate_id", affiliateId)
      .gt("starts_on", todayLocal())
      .neq("rate", currentRate)
      .order("starts_on")
      .limit(1);
    if (error) throw new Error(`Falha ao buscar a próxima comissão: ${error.message}`);
    return data[0] ?? null;
  }

  /** O que já foi pago de verdade: saques e pagamentos antigos. */
  private async getPayments(affiliateId?: string): Promise<Payment[]> {
    const supabase = await createSupabaseServerClient();
    const read = (table: "withdrawals" | "payouts") =>
      selectAll<Payment>((from, to) => {
        let query = supabase.from(table).select("affiliate_id, amount").eq("status", "paid");
        if (affiliateId) query = query.eq("affiliate_id", affiliateId);
        return query.order("id").range(from, to);
      });
    const [withdrawals, legacy] = await Promise.all([read("withdrawals"), read("payouts")]);
    const error = withdrawals.error ?? legacy.error;
    if (error) throw new Error(`Falha ao buscar pagamentos: ${error}`);
    return [...withdrawals.data, ...legacy.data];
  }
}

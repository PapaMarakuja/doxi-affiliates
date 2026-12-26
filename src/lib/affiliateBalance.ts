import type { WithdrawalOverview } from "@/src/types";

/** Virada do sistema antigo pros saques. Espelha _withdrawals_cutover() no banco. */
export const WITHDRAWALS_CUTOVER = new Date("2026-12-01T00:00:00-03:00");

export interface Payment {
  affiliate_id: string | null;
  amount: number;
}

export interface EarnedCommission {
  total: number;
  beforeCutover: number;
}

const sumByAffiliate = (payments: Payment[]): Map<string, number> => {
  const totals = new Map<string, number>();
  for (const { affiliate_id, amount } of payments) {
    if (affiliate_id) totals.set(affiliate_id, (totals.get(affiliate_id) ?? 0) + Number(amount));
  }
  return totals;
};

/**
 * Quanto das comissões já foi pago. Igual ao saldo no banco: pagamento antigo só cobre comissão de antes da
 * virada, então o que passou disso não esconde comissão nova nem o que se deve a outro afiliado.
 */
export function sumPaidCommissions(earned: Map<string, EarnedCommission>, payments: { withdrawals: Payment[]; legacy: Payment[] }): number {
  const withdrawn = sumByAffiliate(payments.withdrawals);
  const legacy = sumByAffiliate(payments.legacy);
  return [...earned].reduce((sum, [id, { total, beforeCutover }]) => {
    const paid = Math.min(beforeCutover, legacy.get(id) ?? 0) + (withdrawn.get(id) ?? 0);
    return sum + Math.min(total, paid);
  }, 0);
}

export interface AffiliateBalance {
  id: string;
  name: string;
  /** Comissão de todas as vendas pagas, liberada ou não. */
  commission: number;
  /** Bônus em dinheiro que a pessoa resgatou. */
  bonus: number;
  /** Cupons de conquista resgatados: não entram no saldo. */
  rewardCoupons: number;
  /** O que já saiu de verdade: saques pagos + pagamentos antigos. */
  paid: number;
  pending: number;
  available: number;
  toRelease: number;
  /** Pedido e ainda não pago. */
  requested: number;
  /** Pago além do que a pessoa ganhou. */
  overpaid: number;
}

type OverviewTotals = Pick<WithdrawalOverview, "liberated" | "toRelease" | "bonusCash" | "legacyDeducted" | "withdrawn" | "available">;

const round = (value: number) => Math.round(value * 100) / 100;

/** Saldo de um afiliado a partir da conta do banco, a mesma que ele vê em Pagamentos. */
export function getAffiliateBalance(
  affiliate: { id: string; name: string },
  overview: OverviewTotals,
  totals: { paid: number; rewardCoupons: number }
): AffiliateBalance {
  const commission = overview.liberated + overview.toRelease;
  const deducted = overview.legacyDeducted + overview.withdrawn;
  const available = Math.max(overview.available, 0);
  // "deducted" soma pago + pedido
  const requested = deducted - totals.paid;
  return {
    ...affiliate,
    commission: round(commission),
    bonus: round(overview.bonusCash),
    rewardCoupons: round(totals.rewardCoupons),
    paid: round(totals.paid),
    pending: round(available + overview.toRelease + requested),
    available: round(available),
    toRelease: round(overview.toRelease),
    requested: round(requested),
    overpaid: round(Math.max(available + overview.toRelease + deducted - commission - overview.bonusCash, 0)),
  };
}

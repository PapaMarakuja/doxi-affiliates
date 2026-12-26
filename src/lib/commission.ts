import type { OrderCommission, WithdrawalOverview } from "@/src/types";

/** Soma das vendas pagas. `pending` é a parte ainda na garantia, que pode ser reembolsada. Sem arredondar: quem mostra arredonda. */
export function sumCommissions(rows: OrderCommission[], now: Date = new Date()): { total: number; pending: number } {
  const paid = rows.filter((row) => row.financial_status === "paid");
  const sum = (list: OrderCommission[]) => list.reduce((acc, row) => acc + row.commission, 0);
  return { total: sum(paid), pending: sum(paid.filter((row) => new Date(row.releases_at) > now)) };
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

const round = (value: number): number => Math.round(value * 100) / 100;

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

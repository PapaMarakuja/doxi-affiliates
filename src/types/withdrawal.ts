import type { PayoutMethod } from "./affiliate";

export type WithdrawalStatus = "requested" | "paid" | "rejected" | "cancelled";

// Mirrors public.withdrawals
export interface Withdrawal {
  id: string;
  affiliate_id: string;
  method: PayoutMethod;
  amount: number;
  bonus_rate: number;
  payout_amount: number;
  pix_key: string | null;
  status: WithdrawalStatus;
  due_date: string;
  requested_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
  rejection_reason: string | null;
  coupon_code: string | null;
  receipt_path: string | null;
  pix_e2e_id: string | null;
}

// Mirrors public.withdrawal_orders
export interface WithdrawalOrder {
  order_id: string;
  withdrawal_id: string;
  commission: number;
}

// Row of rpc get_commissions (not a table)
export interface OrderCommission {
  order_id: string;
  affiliate_id: string;
  created_at: string;
  financial_status: string;
  commission: number;
  releases_at: string;
  /** % que valia no dia da venda. */
  rate: number;
}

// Row of affiliate_commission_rates: a partir deste dia vale esta %
export interface AffiliateCommissionRate {
  affiliate_id: string;
  starts_on: string;
  rate: number;
  created_at: string;
}

// Return of rpc set_commission_rate: efeito nas vendas pagas a partir da data
export interface CommissionRateChange {
  sales: number;
  before: number;
  after: number;
  /** Mudanças dessa data em diante que deixam de valer. */
  replaces: Pick<AffiliateCommissionRate, "starts_on" | "rate">[];
}

// Return of rpc get_withdrawal_overview (not a table)
export interface WithdrawalOverview {
  liberated: number;
  toRelease: number;
  bonusCash: number;
  legacyDeducted: number;
  openingBalance: number;
  withdrawn: number;
  available: number;
  nextAllowedAt: string | null;
  releases: { orderId: string; commission: number; releasesAt: string }[];
  reversals: { orderId: string; commission: number; withdrawalId: string; status: string }[];
}

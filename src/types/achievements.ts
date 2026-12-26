export type AchievementType = 'commission' | 'engagement';
export type AchievementMetric = 'total_commission' | 'cycle_conversions' | 'total_conversions';
export type RewardType = 'coupon' | 'bonus_cash' | 'badge';
export type ResetPeriod = 'never' | 'monthly' | 'weekly';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string | null;
  type: AchievementType;
  metric: AchievementMetric;
  goal: number;
  reward_type: RewardType;
  reward_value: number;
  icon_key: string | null;
  color_hex: string;
  is_repeatable: boolean;
  sort_order: number;
  reset_period: ResetPeriod;
  reset_day: number | null;
  created_at?: string;
}

export interface AffiliateAchievement {
  id: string;
  affiliate_id: string;
  achievement_id: string;
  unlocked_at: string;
  reward_claimed: boolean;
  reward_claimed_at: string | null;
  value_at_unlock: number;

  // Relacionamento opcional (quando você faz o .select('*, achievement_definitions(*)'))
  achievement_definitions?: AchievementDefinition;
}

/** Avanço do afiliado numa conquista (calculado, não é coluna do banco). */
export interface AchievementProgress {
  achievement_id: string;
  value: number;
  unlocked: boolean;
  claimed: boolean;
  /** Data de cada vez em que a meta foi batida, da mais nova pra mais antiga: uma por mês nas mensais, no máximo uma nas vitalícias. */
  medals: string[];
  /** Meta grande ainda longe: o servidor manda a conquista sem nome nem valor. */
  secret: boolean;
}

/** Resposta de GET /api/achievements pro afiliado. */
export interface AffiliateAchievementsData {
  definitions: AchievementDefinition[];
  progress: AchievementProgress[];
  /** Metas batidas no mês passado e ainda não resgatadas. */
  lastMonth: AchievementProgress[];
  stats: { totalSales: number; totalCommission: number; monthSales: number };
}

// API response of GET /api/admin/affiliates-dashboard (not a DB entity)
export interface UnlockedAchievement extends Partial<AchievementDefinition> {
  unlocked_at: string;
}

export interface AffiliateDashboardRow {
  id: string;
  name: string;
  commission_rate: number;
  active_achievements_month: number;
  orders_month: number;
  base_month: number;
  achievements_month: number;
  total_month: number;
  base_total: number;
  achievements_total: number;
  total_all_time: number;
  to_pay: number;
  last_payout_date: string | null;
  unlocked_achievements: UnlockedAchievement[];
  created_at: string;
}

export interface AffiliatesDashboardSummary {
  total_month: number;
  base_month: number;
  achievements_month: number;
  orders_month: number;
  orders_growth: number;
  active_affiliates: number;
  total_affiliates: number;
  pending_payouts: number;
  affiliates_with_pending_payouts: number;
}

export interface AffiliatesDashboardData {
  summary: AffiliatesDashboardSummary;
  affiliates: AffiliateDashboardRow[];
}

// affiliate_achievements selected with "*, achievement_definitions(*), affiliates(name)"
export interface AffiliateAchievementWithAffiliate extends AffiliateAchievement {
  affiliates: { name: string } | null;
}

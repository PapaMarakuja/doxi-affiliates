import type { AchievementDefinition, AchievementType, AchievementMetric, RewardType, ResetPeriod } from "@/src/types/achievements";
import { formatCurrency } from "@/src/lib/utils";

export const ACHIEVEMENT_TYPE_LABELS: Record<AchievementType, string> = {
  commission: "Comissão",
  engagement: "Engajamento",
};

export const ACHIEVEMENT_METRIC_LABELS: Record<AchievementMetric, string> = {
  total_commission: "Comissão Total",
  cycle_conversions: "Vendas no Ciclo",
  total_conversions: "Vendas Totais",
};

export const REWARD_TYPE_LABELS: Record<RewardType, string> = {
  coupon: "Cupom",
  bonus_cash: "Bônus direto no saldo do app",
  badge: "Medalha",
};

/** Prêmio escrito pra caber no meio de uma frase ("para ganhar ..."). */
export function getPrizeLabel({ reward_type, reward_value }: Pick<AchievementDefinition, "reward_type" | "reward_value">): string {
  if (reward_type === "bonus_cash") return `${formatCurrency(reward_value || 0)} no saldo do app`;
  if (reward_type === "coupon") return reward_value > 0 ? `um cupom de ${formatCurrency(reward_value)}` : "um cupom exclusivo";
  return "uma medalha";
}

/** O que acontece depois de resgatar. */
export function getClaimMessage(type: RewardType, value: number): string {
  if (type === "bonus_cash") {
    return `${formatCurrency(value)} de bônus já entrou no seu saldo do app. No saque, em Pagamentos, você escolhe Pix ou cupom com 5% a mais.`;
  }
  if (type === "coupon") {
    return `Nossa equipe foi avisada e vai te mandar ${getPrizeLabel({ reward_type: type, reward_value: value })}. Confira se seu e-mail e telefone estão certos no perfil.`;
  }
  return "Essa medalha agora é sua. Continue assim!";
}

export const RESET_PERIOD_LABELS: Record<ResetPeriod, string> = {
  never: "Nunca (Vitalício)",
  monthly: "Mensal",
  weekly: "Semanal",
};

export const ACHIEVEMENT_TYPE_OPTIONS = Object.entries(ACHIEVEMENT_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export const ACHIEVEMENT_METRIC_OPTIONS = Object.entries(ACHIEVEMENT_METRIC_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export const REWARD_TYPE_OPTIONS = Object.entries(REWARD_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export const RESET_PERIOD_OPTIONS = Object.entries(RESET_PERIOD_LABELS).map(([value, label]) => ({
  value,
  label,
}));

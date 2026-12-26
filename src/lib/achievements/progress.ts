import type { AchievementDefinition, AchievementProgress, AffiliateAchievement } from "@/src/types/achievements";

export interface PaidSale {
  created_at: string;
  commission: number;
}

const DAY_MS = 86_400_000;
/** A conquista secreta se revela com 15% da meta. */
const SECRET_UNTIL = 0.15;
/** O servidor roda em UTC; o ciclo vira à meia-noite de Brasília (sem horário de verão). */
const BRT_OFFSET_MS = 3 * 3_600_000;

/** Início do ciclo atual. "never" conta desde sempre. */
export function getCycleStart(
  period: AchievementDefinition["reset_period"],
  resetDay: number | null,
  now: Date = new Date()
): Date {
  if (period === "never") return new Date(0);

  const local = new Date(now.getTime() - BRT_OFFSET_MS);
  const [year, month, day] = [local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()];

  if (period === "monthly") {
    const start = Math.min(Math.max(resetDay || 1, 1), 28);
    return new Date(Date.UTC(year, day < start ? month - 1 : month, start) + BRT_OFFSET_MS);
  }

  const weekday = Math.min(Math.max(resetDay || 1, 1), 7) % 7; // 7 = domingo
  const daysSince = (local.getUTCDay() - weekday + 7) % 7;
  return new Date(Date.UTC(year, month, day) - daysSince * DAY_MS + BRT_OFFSET_MS);
}

/** Valor da métrica num conjunto de vendas: comissão somada ou número de vendas. */
function measure(metric: AchievementDefinition["metric"], sales: PaidSale[]): number {
  return metric === "total_commission"
    ? Number(sales.reduce((sum, sale) => sum + sale.commission, 0).toFixed(2))
    : sales.length;
}

/** Ciclos em que a meta foi batida. Sai das vendas, então vale pra trás e um reembolso pode tirar a medalha. */
function getMedals(definition: AchievementDefinition, sales: PaidSale[]): string[] {
  const cycles = new Map<number, PaidSale[]>();
  for (const sale of sales.toSorted((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))) {
    const start = getCycleStart(definition.reset_period, definition.reset_day, new Date(sale.created_at)).getTime();
    cycles.set(start, [...(cycles.get(start) ?? []), sale]);
  }
  return [...cycles.values()]
    .flatMap((cycleSales) => {
      const winner = cycleSales.find((_, i) => measure(definition.metric, cycleSales.slice(0, i + 1)) >= definition.goal);
      return winner ? [winner.created_at] : [];
    })
    .reverse();
}

/** Avanço de um afiliado numa conquista. É a única regra: vale pro resgate no servidor e pras telas. */
export function getProgress(
  definition: AchievementDefinition,
  sales: PaidSale[],
  claims: Pick<AffiliateAchievement, "achievement_id" | "unlocked_at">[],
  now: Date = new Date()
): AchievementProgress {
  const cycleStart = getCycleStart(definition.reset_period, definition.reset_day, now);
  const value = measure(definition.metric, sales.filter((sale) => new Date(sale.created_at) >= cycleStart));
  const unlocked = value >= definition.goal;

  // Só a conquista repetível volta a valer no ciclo seguinte
  const claimsSince = definition.is_repeatable ? cycleStart : new Date(0);
  // Quem só dá medalha não precisa de resgate: bateu, ganhou
  const claimed =
    definition.reward_type === "badge"
      ? unlocked
      : claims.some((claim) => claim.achievement_id === definition.id && new Date(claim.unlocked_at) >= claimsSince);

  const isBigGoal =
    definition.reset_period === "never" && definition.goal >= (definition.metric === "total_commission" ? 1000 : 100);
  const secret = isBigGoal && !unlocked && !claimed && value / definition.goal < SECRET_UNTIL;

  return { achievement_id: definition.id, value, unlocked, claimed, secret, medals: getMedals(definition, sales) };
}

/** Tira nome, descrição e valor das secretas. A meta e o tipo do prêmio continuam à mostra. */
export function hideSecrets(definitions: AchievementDefinition[], progress: AchievementProgress[]): AchievementDefinition[] {
  return definitions.map((definition) =>
    progress.some((p) => p.achievement_id === definition.id && p.secret)
      ? {
          ...definition,
          title: "Conquista secreta",
          description: "Continue vendendo para descobrir o que tem aqui.",
          reward_value: 0,
          icon_key: "faGift",
        }
      : definition
  );
}

/**
 * Primeiro mês que dá pra resgatar atrasado. É a virada dos saques (_withdrawals_cutover no banco):
 * bônus com data anterior entra no saldo de abertura e pode sumir na conta.
 */
const LATE_CLAIM_FROM = new Date("2026-12-01T03:00:00Z");

/** O mês passado de uma meta mensal, ou null quando não vale. `endedAt` é o último instante dele. */
export function getLastMonth(
  definition: AchievementDefinition,
  sales: PaidSale[],
  claims: Pick<AffiliateAchievement, "achievement_id" | "unlocked_at">[],
  now: Date = new Date()
): { progress: AchievementProgress; endedAt: Date } | null {
  // shortcut: só metas mensais; se criarem meta semanal com resgate atrasado, tratar aqui
  if (!definition.is_repeatable || definition.reset_period !== "monthly") return null;

  const endedAt = new Date(getCycleStart("monthly", definition.reset_day, now).getTime() - 1);
  if (getCycleStart("monthly", definition.reset_day, endedAt) < LATE_CLAIM_FROM) return null;

  const progress = getProgress(
    definition,
    sales.filter((sale) => new Date(sale.created_at) <= endedAt),
    claims.filter((claim) => new Date(claim.unlocked_at) <= endedAt),
    endedAt
  );
  return { progress, endedAt };
}

export interface NextGoal {
  definition: AchievementDefinition;
  progress: AchievementProgress;
}

/** A meta com prêmio (dinheiro ou cupom) mais perto de sair; medalha só se não sobrar outra. */
export function getNextGoal(definitions: AchievementDefinition[], progress: AchievementProgress[]): NextGoal | null {
  const open = definitions.flatMap((definition) => {
    const current = progress.find((p) => p.achievement_id === definition.id);
    return current && !current.unlocked && !current.claimed && !current.secret ? [{ definition, progress: current }] : [];
  });
  const withPrize = open.filter((goal) => goal.definition.reward_type !== "badge");
  const ratio = (goal: NextGoal) => goal.progress.value / goal.definition.goal;
  return (
    [...(withPrize.length > 0 ? withPrize : open)].sort(
      (a, b) => ratio(b) - ratio(a) || a.definition.goal - b.definition.goal
    )[0] ?? null
  );
}

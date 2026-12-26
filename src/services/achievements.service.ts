import { createSupabaseServerClient, createSupabaseServiceClient } from "@/src/lib/supabase/server";
import { AuthService } from "./auth.service";
import type { ApiResponse } from "@/src/types";
import type {
  AchievementDefinition,
  AffiliateAchievement,
  AffiliateAchievementsData,
  AffiliateAchievementWithAffiliate,
} from "@/src/types/achievements";
import { getCycleStart, getLastMonth, getProgress, hideSecrets, type PaidSale } from "@/src/lib/achievements/progress";
import { calculateOrderCommission, getAffiliateDataStartDate } from "@/src/lib/utils";
import { selectAll } from "@/src/lib/supabase/selectAll";

type ClaimByAchievementInput = {
  affiliateId: string;
  achievementId: string;
  lastMonth?: boolean;
};

export class AchievementsService {
  async getAchievements(): Promise<ApiResponse<AchievementDefinition[]>> {
    const supabase = await createSupabaseServerClient();

    const { data: definitions, error: defError } = await supabase
      .from("achievement_definitions")
      .select("*")
      .order("sort_order", { ascending: true });

    if (defError) {
      return { data: null, error: defError.message };
    }

    return { data: definitions, error: null };
  }

  async getAffiliateAchievements(affiliateId: string): Promise<ApiResponse<AffiliateAchievement[]>> {
    const supabase = await createSupabaseServerClient();
    const { data: affiliateAchievements, error: affError } = await supabase
      .from("affiliate_achievements")
      .select("*, achievement_definitions(*)")
      .eq("affiliate_id", affiliateId);

    if (affError) {
      return { data: null, error: affError.message };
    }

    return { data: affiliateAchievements as AffiliateAchievementWithAffiliate[], error: null };
  }

  async getAllAffiliateAchievements(affiliateId?: string): Promise<ApiResponse<AffiliateAchievementWithAffiliate[]>> {
    const supabase = await createSupabaseServerClient();

    let query = supabase
      .from("affiliate_achievements")
      .select("*, achievement_definitions(*), affiliates(name)");

    if (affiliateId) {
      query = query.eq("affiliate_id", affiliateId);
    }

    const { data: affiliateAchievements, error: affError } = await query;

    if (affError) {
      return { data: null, error: affError.message };
    }

    return { data: affiliateAchievements, error: null };
  }


  async createAchievement(payload: Partial<AchievementDefinition>): Promise<ApiResponse<AchievementDefinition>> {
    const authService = new AuthService();
    const { data: authData } = await authService.getProfile();
    if (!authData || authData.profile.role !== "admin") {
      return { data: null, error: "Acesso negado." };
    }

    const supabase = await createSupabaseServiceClient();

    const { data, error } = await supabase
      .from("achievement_definitions")
      .insert(payload)
      .select()
      .single();

    if (error) return { data: null, error: error.message };
    return { data, error: null };
  }

  async updateAchievement(id: string | number, payload: Partial<AchievementDefinition>): Promise<ApiResponse<AchievementDefinition>> {
    const authService = new AuthService();
    const { data: authData } = await authService.getProfile();
    if (!authData || authData.profile.role !== "admin") {
      return { data: null, error: "Acesso negado." };
    }

    const supabase = await createSupabaseServiceClient();
    const lockedError = await this.getPrizeLockError(id, payload);
    if (lockedError) return { data: null, error: lockedError };

    const { data, error } = await supabase
      .from("achievement_definitions")
      .update(payload)
      .eq("id", id)
      .select()
      .single();

    if (error) return { data: null, error: error.message };
    return { data, error: null };
  }

  async deleteAchievement(id: string | number): Promise<ApiResponse<{ success: boolean }>> {
    const authService = new AuthService();
    const { data: authData } = await authService.getProfile();
    if (!authData || authData.profile.role !== "admin") {
      return { data: null, error: "Acesso negado." };
    }

    const supabase = await createSupabaseServiceClient();
    const lockedError = await this.getPrizeLockError(id);
    if (lockedError) return { data: null, error: lockedError };

    const { error } = await supabase
      .from("achievement_definitions")
      .delete()
      .eq("id", id);

    if (error) return { data: null, error: error.message };
    return { data: { success: true }, error: null };
  }

  async claimReward(achievementRowId: string): Promise<ApiResponse<AffiliateAchievement>> {
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase.rpc("claim_achievement_reward", {
      achievement_row_id: achievementRowId
    });

    if (error) return { data: null, error: error.message };
    return { data: data as AffiliateAchievement, error: null };
  }

  async claimRewardByAchievement({
    affiliateId,
    achievementId,
    lastMonth = false
  }: ClaimByAchievementInput): Promise<ApiResponse<AffiliateAchievement>> {
    const history = await this.getHistory(affiliateId);
    if (history.error || !history.data) return { data: null, error: history.error };

    const { definitions, claims, sales } = history.data;
    const definition = definitions.find((d) => d.id === achievementId);
    if (!definition) return { data: null, error: "Conquista não encontrada." };

    const now = new Date();
    const previous = lastMonth ? getLastMonth(definition, sales, claims, now) : null;
    if (lastMonth && !previous) return { data: null, error: "Esta conquista não tem prêmio do mês passado." };

    const progress = previous?.progress ?? getProgress(definition, sales, claims, now);
    if (progress.claimed) {
      return { data: null, error: definition.is_repeatable ? "Você já resgatou neste mês." : "Você já resgatou esta conquista." };
    }
    if (!progress.unlocked) return { data: null, error: "Você ainda não chegou nessa meta." };

    return this.createAndClaimAchievement({
      affiliateId,
      definition,
      valueAtUnlock: progress.value,
      cycleEndedAt: previous?.endedAt
    });
  }

  /** Conquistas, avanço e números do afiliado: usado nas telas e pra validar o resgate. */
  async getAffiliateOverview(affiliateId: string): Promise<ApiResponse<AffiliateAchievementsData>> {
    const history = await this.getHistory(affiliateId);
    if (history.error || !history.data) return { data: null, error: history.error };

    const now = new Date();
    const { definitions, claims, sales } = history.data;
    const monthStart = getCycleStart("monthly", 1, now);
    const progress = definitions.map((definition) => getProgress(definition, sales, claims, now));
    return {
      data: {
        definitions: hideSecrets(definitions, progress),
        progress,
        lastMonth: definitions.flatMap((definition) => {
          const last = getLastMonth(definition, sales, claims, now)?.progress;
          return last?.unlocked && !last.claimed ? [last] : [];
        }),
        stats: {
          totalSales: sales.length,
          totalCommission: Number(sales.reduce((sum, sale) => sum + sale.commission, 0).toFixed(2)),
          monthSales: sales.filter((sale) => new Date(sale.created_at) >= monthStart).length,
        },
      },
      error: null,
    };
  }

  private async getHistory(
    affiliateId: string
  ): Promise<ApiResponse<{ definitions: AchievementDefinition[]; claims: AffiliateAchievement[]; sales: PaidSale[] }>> {
    const [definitions, claims, sales] = await Promise.all([
      this.getAchievements(),
      this.getAffiliateAchievements(affiliateId),
      this.getPaidSales(affiliateId),
    ]);
    const error = definitions.error ?? claims.error ?? sales.error;
    if (error || !definitions.data || !claims.data || !sales.data) {
      return { data: null, error: error ?? "Erro ao carregar as conquistas." };
    }
    return { data: { definitions: definitions.data, claims: claims.data, sales: sales.data }, error: null };
  }

  /** O saldo do afiliado lê o valor atual do prêmio: mudar ou apagar depois de um resgate mexeria no dinheiro de quem já ganhou. */
  private async getPrizeLockError(id: string | number, payload?: Partial<AchievementDefinition>): Promise<string | null> {
    const supabase = await createSupabaseServiceClient();
    const [definition, claims] = await Promise.all([
      supabase.from("achievement_definitions").select("reward_type, reward_value").eq("id", id).maybeSingle(),
      supabase.from("affiliate_achievements").select("id", { count: "exact", head: true }).eq("achievement_id", id),
    ]);
    const error = definition.error ?? claims.error;
    if (error) return error.message;
    if (!definition.data || !claims.count) return null;

    const current = definition.data;
    const prizeChanged =
      !payload ||
      (payload.reward_type !== undefined && payload.reward_type !== current.reward_type) ||
      (payload.reward_value !== undefined && Number(payload.reward_value ?? 0) !== Number(current.reward_value ?? 0));
    return prizeChanged
      ? "Alguém já resgatou esta conquista, então o prêmio dela não pode mudar nem ser apagado. Crie uma nova."
      : null;
  }

  private async getPaidSales(affiliateId: string): Promise<ApiResponse<PaidSale[]>> {
    const supabase = await createSupabaseServerClient();
    const base = await this.getAffiliateBaseInfo(affiliateId);
    if (base.error) return { data: null, error: base.error };
    if (!base.data) return { data: null, error: "Afiliado não encontrado." };

    const { data: coupons, error: couponError } = await supabase.from("coupons").select("id").eq("affiliate_id", affiliateId);
    if (couponError) return { data: null, error: couponError.message };

    const couponIds = (coupons ?? []).map((coupon) => coupon.id);
    if (!couponIds.length) return { data: [], error: null };

    const startDate = getAffiliateDataStartDate(base.data.created_at);
    const { data: orders, error: orderError } = await selectAll((from, to) => {
      let query = supabase
        .from("orders")
        .select("created_at, financial_status, total_amount, total_discounts, shipping_cost")
        .in("coupon_id", couponIds)
        .eq("financial_status", "paid");
      if (startDate) query = query.gte("created_at", startDate);
      return query.order("id").range(from, to);
    });
    if (orderError) return { data: null, error: orderError };

    const rate = Number(base.data.commission_rate ?? 0);
    return {
      data: orders.map((order) => ({ created_at: order.created_at, commission: calculateOrderCommission(order, rate) })),
      error: null,
    };
  }

  private async getAffiliateBaseInfo(
    affiliateId: string
  ): Promise<ApiResponse<{ commission_rate: number | null; created_at: string } | null>> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("affiliates")
      .select("commission_rate, created_at")
      .eq("id", affiliateId)
      .maybeSingle();

    if (error) return { data: null, error: error.message };
    return {
      data: data
        ? {
          commission_rate: data.commission_rate,
          created_at: data.created_at,
        }
        : null,
      error: null,
    };
  }

  private async createAndClaimAchievement(params: {
    affiliateId: string;
    definition: AchievementDefinition;
    valueAtUnlock: number;
    /** Só no resgate do mês passado: a data do resgate vira o último instante dele. */
    cycleEndedAt?: Date;
  }): Promise<ApiResponse<AffiliateAchievement>> {
    const supabase = await createSupabaseServiceClient();
    // Datado no mês em que foi ganho, não gasta o resgate do mês atual
    const unlockedAt = params.cycleEndedAt ?? new Date();

    const { data: createdRow, error: createError } = await supabase
      .from("affiliate_achievements")
      .insert({
        affiliate_id: params.affiliateId,
        achievement_id: params.definition.id,
        value_at_unlock: params.valueAtUnlock,
        unlocked_at: unlockedAt.toISOString(),
        reward_claimed: false
      })
      .select("*")
      .single();

    // 23505: a trava do banco barrou um resgate repetido (dois cliques juntos)
    if (createError?.code === "23505") return { data: null, error: "Este prêmio já foi resgatado. Recarregue a página." };
    if (createError || !createdRow) {
      return { data: null, error: createError?.message ?? "Erro ao criar conquista desbloqueada." };
    }

    const claimResult = await this.claimReward(createdRow.id);
    if (claimResult.error) {
      await supabase
        .from("affiliate_achievements")
        .delete()
        .eq("id", createdRow.id);

      return { data: null, error: claimResult.error };
    }

    return { data: claimResult.data ?? createdRow, error: null };
  }
}

import { after } from "next/server";
import { sendRewardCouponEmail } from "@/src/lib/email";
import { AchievementsService } from "@/src/services/achievements.service";
import { AuthService } from "@/src/services/auth.service";
import { AffiliateService } from "@/src/services/affiliate.service";

export async function POST(request: Request) {
  try {
    const authService = new AuthService();
    const { data: authData } = await authService.getProfile();

    if (!authData) {
      return Response.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { achievement_id, last_month } = await request.json();

    if (!achievement_id) {
      return Response.json(
        { error: "ID da conquista é obrigatório" },
        { status: 400 }
      );
    }

    const affiliateService = new AffiliateService();
    const affiliate = await affiliateService.getAffiliateByUserId(authData.user.id);
    if (!affiliate) {
      return Response.json({ error: "Afiliado não encontrado." }, { status: 404 });
    }

    const achievementsService = new AchievementsService();
    const result = await achievementsService.claimRewardByAchievement({
      affiliateId: affiliate.id,
      achievementId: achievement_id,
      lastMonth: last_month === true
    });

    if (result.error) {
      return Response.json({ error: result.error }, { status: 400 });
    }

    // Bônus em dinheiro entra no saldo sozinho; o cupom alguém da equipe precisa criar e enviar
    const { data: definitions } = await achievementsService.getAchievements();
    const definition = definitions?.find((d) => d.id === achievement_id);
    if (definition?.reward_type === "coupon") {
      const appUrl = new URL(request.url).origin;
      after(() =>
        sendRewardCouponEmail({
          affiliateId: affiliate.id,
          affiliateName: affiliate.name,
          contact: [affiliate.contact_email, affiliate.contact_phone].filter(Boolean).join(" · ") || "sem contato no perfil",
          achievement: definition.title,
          amount: definition.reward_value,
          appUrl,
        }).catch((err) => console.error("[achievements] e-mail do cupom falhou:", err))
      );
    }

    return Response.json({ data: result.data });
  } catch (error) {
    return Response.json({ error: "Erro interno do servidor." }, { status: 500 });
  }
}

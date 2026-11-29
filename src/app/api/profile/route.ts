import { after } from "next/server";
import { getAuthenticatedAffiliate } from "@/src/lib/auth/session";
import { sendPixKeyChangedEmail } from "@/src/lib/email";
import { ProfileService, type UpdateProfilePayload } from "@/src/services/profile.service";
import { validateProfileUpdate, hasValidationErrors } from "@/src/lib/profileValidation";

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as Partial<UpdateProfilePayload>;

    const errors = validateProfileUpdate(body);
    if (hasValidationErrors(errors)) {
      const firstError = Object.values(errors).find(Boolean);
      return Response.json({ error: firstError }, { status: 422 });
    }

    // Chave antes da alteração (admin não tem afiliado: sem alerta).
    const { data: before } = await getAuthenticatedAffiliate();

    const profileService = new ProfileService();
    const result = await profileService.updateProfile(body);

    if (result.error || !result.data) {
      return Response.json(
        { error: result.error ?? "Erro ao atualizar o perfil." },
        { status: 500 }
      );
    }

    const updated = result.data.affiliate;
    if (before && updated && before.pix_key !== updated.pix_key && updated.contact_email) {
      const appUrl = new URL(request.url).origin;
      const to = updated.contact_email;
      after(() =>
        sendPixKeyChangedEmail(to, updated.name, appUrl).catch((err) =>
          console.error("[profile] e-mail de troca de PIX falhou:", err)
        )
      );
    }

    return Response.json({ data: result.data });
  } catch {
    return Response.json({ error: "Erro interno do servidor." }, { status: 500 });
  }
}

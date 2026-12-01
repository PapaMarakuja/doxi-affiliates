import { getAuthenticatedProfile } from "@/src/lib/auth/session";
import { sendSupportEmail } from "@/src/lib/email";
import { SUPPORT_TOPICS } from "@/src/lib/utils";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: Request) {
  const { data: session, error: authError } = await getAuthenticatedProfile();
  if (authError || !session) return Response.json({ error: "Faça login para enviar uma mensagem." }, { status: 401 });

  let body: { topic?: unknown; email?: unknown; message?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Requisição inválida." }, { status: 400 });
  }

  const topic = typeof body.topic === "string" ? body.topic : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!SUPPORT_TOPICS.includes(topic)) return Response.json({ error: "Escolha um assunto." }, { status: 400 });
  if (!EMAIL_RE.test(email) || email.length > 254) return Response.json({ error: "E-mail inválido." }, { status: 400 });
  if (message.length < 10) return Response.json({ error: "Conte um pouquinho mais na mensagem." }, { status: 400 });
  if (message.length > 4000) return Response.json({ error: "A mensagem passou de 4.000 caracteres." }, { status: 400 });

  try {
    await sendSupportEmail({ name: session.profile.name, role: session.profile.role, replyTo: email, topic, message });
    return Response.json({ ok: true });
  } catch (err) {
    console.error("POST /api/suporte error:", err);
    return Response.json({ error: "Não foi possível enviar agora. Tente de novo em instantes." }, { status: 500 });
  }
}

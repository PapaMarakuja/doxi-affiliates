import { getAuthenticatedUser } from "@/src/lib/auth/session";
import { createSupabaseServerClient, createSupabaseServiceClient } from "@/src/lib/supabase/server";

const RECEIPTS_BUCKET = "withdrawal-receipts";

/**
 * GET /api/withdrawals/[id]/receipt: redireciona para um link assinado (60s) do comprovante.
 * A leitura do saque passa pela RLS (dono ou admin); só então o service role assina o arquivo.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { data: user, error: authError } = await getAuthenticatedUser();
  if (authError || !user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  try {
    const supabase = await createSupabaseServerClient();
    const { data: withdrawal } = await supabase.from("withdrawals").select("receipt_path").eq("id", id).maybeSingle();
    if (!withdrawal?.receipt_path) {
      return Response.json({ error: "Comprovante não encontrado." }, { status: 404 });
    }

    const service = await createSupabaseServiceClient();
    const { data, error } = await service.storage.from(RECEIPTS_BUCKET).createSignedUrl(withdrawal.receipt_path, 60);
    if (error || !data) {
      return Response.json({ error: "Não foi possível abrir o comprovante." }, { status: 500 });
    }
    return Response.redirect(data.signedUrl, 302);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro interno do servidor";
    return Response.json({ error: message }, { status: 500 });
  }
}

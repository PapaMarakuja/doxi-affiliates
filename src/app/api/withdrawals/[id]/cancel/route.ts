import { getAuthenticatedAffiliate } from "@/src/lib/auth/session";
import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import type { Withdrawal } from "@/src/types";

/** POST /api/withdrawals/[id]/cancel: o afiliado cancela um saque ainda não processado. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { data: affiliate, error: authError } = await getAuthenticatedAffiliate();
  if (authError || !affiliate) {
    return Response.json({ error: authError ?? "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("cancel_withdrawal", { p_withdrawal_id: id });
    if (error) {
      return Response.json({ error: error.message }, { status: 422 });
    }
    return Response.json({ data: data as Withdrawal });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro interno do servidor";
    return Response.json({ error: message }, { status: 500 });
  }
}

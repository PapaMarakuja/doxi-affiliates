import { getAuthenticatedAdmin } from "@/src/lib/auth/session";
import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import type { Affiliate, Withdrawal, WithdrawalStatus } from "@/src/types";

export type AdminWithdrawal = Withdrawal & { affiliates: Pick<Affiliate, "name"> | null };

const STATUSES: WithdrawalStatus[] = ["requested", "paid", "rejected", "cancelled"];

/** GET /api/admin/withdrawals?status=requested: fila de saques (pendentes ordenados pelo prazo). */
export async function GET(request: Request) {
  const { data: admin, error: adminError } = await getAuthenticatedAdmin();
  if (adminError || !admin) {
    const status = adminError === "Forbidden: admin access required" ? 403 : 401;
    return Response.json({ error: adminError ?? "Unauthorized" }, { status });
  }

  const statusParam = new URL(request.url).searchParams.get("status");
  const status = STATUSES.find((s) => s === statusParam);

  try {
    const supabase = await createSupabaseServerClient();
    let query = supabase.from("withdrawals").select("*, affiliates(name)");
    if (status) query = query.eq("status", status);
    query = status === "requested"
      ? query.order("due_date", { ascending: true }).order("requested_at", { ascending: true })
      : query.order("requested_at", { ascending: false });

    const { data, error } = await query;
    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }
    return Response.json({ data: (data ?? []) as AdminWithdrawal[] });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro interno do servidor";
    return Response.json({ error: message }, { status: 500 });
  }
}

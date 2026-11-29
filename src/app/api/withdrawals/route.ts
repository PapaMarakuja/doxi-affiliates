import { after } from "next/server";
import { getAuthenticatedAffiliate } from "@/src/lib/auth/session";
import { sendWithdrawalEmails } from "@/src/lib/email";
import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import type { Payout, PayoutMethod, Withdrawal, WithdrawalOverview } from "@/src/types";

export interface WithdrawalsPageData {
  overview: WithdrawalOverview;
  withdrawals: Withdrawal[];
  legacyPayouts: Pick<Payout, "id" | "amount" | "status" | "created_at" | "paid_at">[];
  pixKey: string | null;
  payoutMethod: PayoutMethod | null;
}

/** GET /api/withdrawals: saldo (calculado no banco), saques novos e histórico legado do afiliado logado. */
export async function GET() {
  const { data: affiliate, error: authError } = await getAuthenticatedAffiliate();
  if (authError || !affiliate) {
    return Response.json({ error: authError ?? "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const [overview, withdrawals, legacy] = await Promise.all([
      supabase.rpc("get_withdrawal_overview"),
      supabase.from("withdrawals").select("*").eq("affiliate_id", affiliate.id).order("requested_at", { ascending: false }),
      supabase
        .from("payouts")
        .select("id, amount, status, created_at, paid_at")
        .eq("affiliate_id", affiliate.id)
        .order("created_at", { ascending: false }),
    ]);

    const failed = overview.error ?? withdrawals.error ?? legacy.error;
    if (failed) {
      return Response.json({ error: failed.message }, { status: 500 });
    }

    const data: WithdrawalsPageData = {
      overview: overview.data as WithdrawalOverview,
      withdrawals: (withdrawals.data ?? []) as Withdrawal[],
      legacyPayouts: legacy.data ?? [],
      pixKey: affiliate.pix_key,
      payoutMethod: affiliate.payout_method,
    };
    return Response.json({ data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro interno do servidor";
    return Response.json({ error: message }, { status: 500 });
  }
}

/** POST /api/withdrawals { amount, method }: todas as regras (mínimo, saldo, semana, PIX) são validadas na RPC com lock. */
export async function POST(request: Request) {
  const { data: affiliate, error: authError } = await getAuthenticatedAffiliate();
  if (authError || !affiliate) {
    return Response.json({ error: authError ?? "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Requisição inválida." }, { status: 400 });
  }

  const { amount, method } = (body ?? {}) as { amount?: unknown; method?: unknown };
  if (typeof amount !== "number" || !Number.isFinite(amount) || (method !== "pix" && method !== "cupom")) {
    return Response.json({ error: "Informe um valor e a forma de saque (PIX ou Cupom)." }, { status: 400 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("request_withdrawal", { p_amount: amount, p_method: method });
    if (error) {
      // Mensagens de regra de negócio vêm prontas da RPC (raise exception).
      return Response.json({ error: error.message }, { status: 422 });
    }

    const withdrawal = data as Withdrawal;
    const appUrl = new URL(request.url).origin;
    after(() =>
      sendWithdrawalEmails("requested", {
        affiliateName: affiliate.name,
        affiliateEmail: affiliate.contact_email,
        method: withdrawal.method,
        amount: withdrawal.amount,
        payoutAmount: withdrawal.payout_amount,
        dueDate: withdrawal.due_date,
        pixKey: withdrawal.pix_key,
        appUrl,
      }).catch((err) => console.error("[withdrawals] e-mail de solicitação falhou:", err))
    );
    return Response.json({ data: withdrawal }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro interno do servidor";
    return Response.json({ error: message }, { status: 500 });
  }
}

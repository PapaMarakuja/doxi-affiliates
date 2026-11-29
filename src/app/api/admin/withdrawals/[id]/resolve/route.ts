import { after } from "next/server";
import { getAuthenticatedAdmin } from "@/src/lib/auth/session";
import { sendWithdrawalEmails } from "@/src/lib/email";
import { createSupabaseServerClient, createSupabaseServiceClient } from "@/src/lib/supabase/server";
import type { Withdrawal } from "@/src/types";

const RECEIPTS_BUCKET = "withdrawal-receipts";
const MAX_RECEIPT_BYTES = 1024 * 1024; // mesmo limite do bucket
const RECEIPT_EXTENSIONS: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};

const text = (form: FormData, key: string) => {
  const value = form.get(key);
  return typeof value === "string" && value.trim() ? value.trim() : null;
};

/**
 * POST /api/admin/withdrawals/[id]/resolve (multipart)
 *   status=paid: PIX exige `receipt` (arquivo) e aceita `pix_e2e_id`; Cupom exige `coupon_code`.
 *   status=rejected: exige `rejection_reason`.
 * A transição em si (só de "requested", só admin) é validada na RPC resolve_withdrawal.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { data: admin, error: adminError } = await getAuthenticatedAdmin();
  if (adminError || !admin) {
    const status = adminError === "Forbidden: admin access required" ? 403 : 401;
    return Response.json({ error: adminError ?? "Unauthorized" }, { status });
  }

  const { id } = await params;
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Requisição inválida." }, { status: 400 });
  }

  const status = text(form, "status");
  if (status !== "paid" && status !== "rejected") {
    return Response.json({ error: "Status inválido." }, { status: 400 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: withdrawal } = await supabase
      .from("withdrawals")
      .select("affiliate_id, method, status")
      .eq("id", id)
      .maybeSingle<Pick<Withdrawal, "affiliate_id" | "method" | "status">>();
    if (!withdrawal) {
      return Response.json({ error: "Saque não encontrado." }, { status: 404 });
    }
    if (withdrawal.status !== "requested") {
      return Response.json({ error: "Este saque já foi processado." }, { status: 422 });
    }

    const service = await createSupabaseServiceClient();
    let receiptPath: string | null = null;

    if (status === "paid" && withdrawal.method === "pix") {
      const receipt = form.get("receipt");
      if (!(receipt instanceof File) || receipt.size === 0) {
        return Response.json({ error: "Anexe o comprovante do PIX." }, { status: 422 });
      }
      const extension = RECEIPT_EXTENSIONS[receipt.type];
      if (!extension) {
        return Response.json({ error: "Comprovante deve ser imagem (WebP, JPG, PNG) ou PDF." }, { status: 422 });
      }
      if (receipt.size > MAX_RECEIPT_BYTES) {
        return Response.json({ error: "Comprovante maior que 1 MB." }, { status: 422 });
      }

      receiptPath = `${withdrawal.affiliate_id}/${id}.${extension}`;
      const { error: uploadError } = await service.storage
        .from(RECEIPTS_BUCKET)
        .upload(receiptPath, receipt, { contentType: receipt.type, upsert: true });
      if (uploadError) {
        return Response.json({ error: `Falha ao enviar comprovante: ${uploadError.message}` }, { status: 500 });
      }
    }

    const { data, error } = await supabase.rpc("resolve_withdrawal", {
      p_withdrawal_id: id,
      p_status: status,
      p_coupon_code: text(form, "coupon_code"),
      p_receipt_path: receiptPath,
      p_pix_e2e_id: text(form, "pix_e2e_id"),
      p_rejection_reason: text(form, "rejection_reason"),
    });

    if (error) {
      // Não deixa arquivo órfão ocupando o bucket se a transição falhou.
      if (receiptPath) await service.storage.from(RECEIPTS_BUCKET).remove([receiptPath]);
      const message = error.message.includes("withdrawals_paid_complete")
        ? "Informe o código do cupom criado na Nuvemshop."
        : error.message.includes("withdrawals_rejected_reason")
          ? "Informe o motivo da recusa."
          : error.message;
      return Response.json({ error: message }, { status: 422 });
    }

    const resolved = data as Withdrawal;
    const appUrl = new URL(request.url).origin;
    after(async () => {
      try {
        const { data: affiliate } = await service
          .from("affiliates")
          .select("name, contact_email")
          .eq("id", resolved.affiliate_id)
          .single<{ name: string; contact_email: string | null }>();
        if (!affiliate) return;
        await sendWithdrawalEmails(resolved.status === "rejected" ? "rejected" : "paid", {
          affiliateName: affiliate.name,
          affiliateEmail: affiliate.contact_email,
          method: resolved.method,
          amount: resolved.amount,
          payoutAmount: resolved.payout_amount,
          dueDate: resolved.due_date,
          pixKey: resolved.pix_key,
          couponCode: resolved.coupon_code,
          rejectionReason: resolved.rejection_reason,
          appUrl,
        });
      } catch (err) {
        console.error("[withdrawals] e-mail de resolução falhou:", err);
      }
    });
    return Response.json({ data: resolved });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro interno do servidor";
    return Response.json({ error: message }, { status: 500 });
  }
}

import { createSupabaseServiceClient } from "@/src/lib/supabase/server";
import { summarizeCashback, type CashbackEntryRow, type OrderCashback, type OrderReviewRow } from "@/src/lib/cashback";

const CHUNK = 100;

export class CashbackRepository {
  /**
   * Cashback e avaliações de cada pedido, pelo external_order_id. As tabelas são do doxi-addons e só o service role lê:
   * chame apenas com pedidos que o usuário já pode ver. É informativo, então uma falha aqui não derruba a tela de vendas.
   */
  async getByOrders(externalOrderIds: (string | null)[]): Promise<Map<string, OrderCashback>> {
    const ids = externalOrderIds.filter((id): id is string => !!id && /^\d+$/.test(id));
    if (ids.length === 0) return new Map();
    const supabase = await createSupabaseServiceClient();
    const chunks = Array.from({ length: Math.ceil(ids.length / CHUNK) }, (_, i) => ids.slice(i * CHUNK, (i + 1) * CHUNK));

    const entries: CashbackEntryRow[] = [];
    const reviews: OrderReviewRow[] = [];
    await Promise.all(
      chunks.map(async (part) => {
        const [e, r] = await Promise.all([
          supabase.from("cashback_entries").select("order_id, kind, amount").in("order_id", part),
          supabase.from("reviews").select("order_id, photos").eq("status", "aprovada").in("order_id", part),
        ]);
        // PGRST205: a tabela ainda não existe (007_cashback_saldo.sql não rodada)
        if (e.error && e.error.code !== "PGRST205") console.error("[Cashback] extrato:", e.error.message);
        if (r.error) console.error("[Cashback] avaliações:", r.error.message);
        entries.push(...((e.data ?? []) as CashbackEntryRow[]));
        reviews.push(...((r.data ?? []) as OrderReviewRow[]));
      })
    );
    return summarizeCashback(entries, reviews);
  }
}

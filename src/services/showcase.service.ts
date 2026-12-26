import { createSupabaseServiceClient } from "@/src/lib/supabase/server";
import { selectAll } from "@/src/lib/supabase/selectAll";
import { addDays } from "@/src/lib/utils";
import { NuvemshopService } from "@/src/services/nuvemshop.service";
import type { ShowcaseProduct } from "@/src/types";

const BEST_SELLER_DAYS = 60;
const BEST_SELLER_COUNT = 6;
const RESTOCK_DAYS = 30;

interface SoldItem {
  id: string;
  quantity: number;
  products: { external_product_id: string };
}

/**
 * Vitrine que o afiliado usa pra divulgar. Lê vendas da loja inteira com o service client,
 * por isso só devolve a posição no ranking, nunca quantidade ou faturamento.
 */
export class ShowcaseService {
  async getProducts(): Promise<ShowcaseProduct[]> {
    const [catalog, sold, restocked] = await Promise.all([
      new NuvemshopService().getProductsInStock(),
      this.getSoldByProduct(),
      this.getRestockedVariants(),
    ]);

    const ranking = catalog
      .filter((product) => sold.has(String(product.id)))
      .sort((a, b) => (sold.get(String(b.id)) ?? 0) - (sold.get(String(a.id)) ?? 0))
      .slice(0, BEST_SELLER_COUNT)
      .map((product) => product.id);

    return catalog.map(({ variants, ...product }) => {
      const position = ranking.indexOf(product.id);
      const sizes = variants.flatMap((variant) => restocked.get(variant.id) ?? []);
      return {
        ...product,
        best_seller_rank: position === -1 ? null : position + 1,
        restocked_sizes: [...new Set(sizes)],
      };
    });
  }

  private async getSoldByProduct(): Promise<Map<string, number>> {
    const supabase = await createSupabaseServiceClient();
    const since = addDays(new Date(), -BEST_SELLER_DAYS).toISOString();
    const { data, error } = await selectAll((from, to) =>
      supabase
        .from("order_items")
        .select("id, quantity, products!inner(external_product_id), orders!inner(id)")
        .eq("products.source", "nuvemshop")
        .eq("orders.financial_status", "paid")
        .gte("orders.created_at", since)
        .order("id")
        .range(from, to)
    );
    if (error) throw new Error(error);

    const sold = new Map<string, number>();
    // Sem os tipos gerados do banco, o supabase-js tipa a relação como array (em execução é um objeto)
    for (const item of data as unknown as SoldItem[]) {
      const id = item.products.external_product_id;
      sold.set(id, (sold.get(id) ?? 0) + item.quantity);
    }
    return sold;
  }

  /** O aviso de "chegou" só sai quando o tamanho volta: é o único registro de reposição que existe. */
  private async getRestockedVariants(): Promise<Map<number, string>> {
    const supabase = await createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("restock_subscriptions")
      .select("variant_id, variant_label")
      .gte("notified_at", addDays(new Date(), -RESTOCK_DAYS).toISOString());
    if (error) throw new Error(error.message);
    return new Map((data ?? []).map((row) => [Number(row.variant_id), String(row.variant_label)]));
  }
}

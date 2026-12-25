import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import type {
  PricingCategory,
  PricingFabric,
  PricingPieceWithFabrics,
  SavePricingCategoryBody,
  SavePricingFabricBody,
  SavePricingPieceBody,
} from "@/src/types/pricing";

/** Calculadora de preços. Usa a sessão do usuário: o RLS só deixa admin ler e gravar. */
export class PricingRepository {
  async listPieces(): Promise<PricingPieceWithFabrics[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("pricing_pieces")
      .select("*, pricing_piece_fabrics(*)")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as PricingPieceWithFabrics[];
  }

  /** Grava a roupa e depois os tecidos dela. Os desmarcados saem por último: se algo falhar no meio, nada se perde. */
  async savePiece({ piece, fabrics }: SavePricingPieceBody): Promise<string> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("pricing_pieces").upsert({ ...piece, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);

    if (fabrics.length) {
      const { error: linkError } = await supabase
        .from("pricing_piece_fabrics")
        .upsert(fabrics.map((f) => ({ piece_id: piece.id, fabric_id: f.fabric_id, meters_per_piece: f.meters_per_piece })));
      if (linkError) throw new Error(linkError.message);
    }

    const removal = supabase.from("pricing_piece_fabrics").delete().eq("piece_id", piece.id);
    const { error: removeError } = await (fabrics.length
      ? removal.not("fabric_id", "in", `(${fabrics.map((f) => f.fabric_id).join(",")})`)
      : removal);
    if (removeError) throw new Error(removeError.message);
    return piece.id;
  }

  async deletePiece(id: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("pricing_pieces").delete().eq("id", id);
    if (error) throw new Error(error.message);
  }

  async listCategories(): Promise<PricingCategory[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("pricing_categories").select("*").order("name");
    if (error) throw new Error(error.message);
    return (data ?? []) as PricingCategory[];
  }

  async saveCategory(category: SavePricingCategoryBody): Promise<PricingCategory> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("pricing_categories")
      .upsert({ ...category, updated_at: new Date().toISOString() })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as PricingCategory;
  }

  async deleteCategory(id: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("pricing_categories").delete().eq("id", id);
    // 23503: a chave estrangeira não deixa apagar pasta com roupa ou pasta dentro
    if (error?.code === "23503") throw new Error("Essa categoria não está vazia. Mova o que tem dentro antes de excluir.");
    if (error) throw new Error(error.message);
  }

  async listFabrics(): Promise<PricingFabric[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("pricing_fabric_library").select("*").order("name");
    if (error) throw new Error(error.message);
    return (data ?? []) as PricingFabric[];
  }

  async saveFabric(fabric: SavePricingFabricBody): Promise<PricingFabric> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("pricing_fabric_library")
      .upsert({ ...fabric, updated_at: new Date().toISOString() })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as PricingFabric;
  }

  async deleteFabric(id: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("pricing_fabric_library").delete().eq("id", id);
    // 23503: a chave estrangeira não deixa apagar tecido usado em alguma roupa
    if (error?.code === "23503") throw new Error("Esse tecido está em uma roupa salva. Desmarque ele na roupa antes de excluir.");
    if (error) throw new Error(error.message);
  }
}

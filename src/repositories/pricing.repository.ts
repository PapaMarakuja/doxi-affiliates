import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import type { PricingPieceWithFabrics, SavePricingPieceBody } from "@/src/types/pricing";

/** Calculadora de preços. Usa a sessão do usuário: o RLS só deixa admin ler e gravar. */
export class PricingRepository {
  async listPieces(): Promise<PricingPieceWithFabrics[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("pricing_pieces")
      .select("*, pricing_fabrics(*)")
      .order("created_at", { ascending: true })
      .order("position", { referencedTable: "pricing_fabrics", ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as PricingPieceWithFabrics[];
  }

  /** Grava a peça e substitui os tecidos numa transação (RPC `save_pricing_piece`). */
  async savePiece(body: SavePricingPieceBody): Promise<string> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("save_pricing_piece", { p_piece: body.piece, p_fabrics: body.fabrics });
    if (error) throw new Error(error.message);
    return data as string;
  }

  async deletePiece(id: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("pricing_pieces").delete().eq("id", id);
    if (error) throw new Error(error.message);
  }
}

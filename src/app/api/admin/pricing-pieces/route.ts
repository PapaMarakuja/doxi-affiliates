import { getErrorMessage } from "@/src/lib/utils";
import { requireAdmin, UUID_RE, validNumber } from "@/src/lib/pricingApi";
import { PricingRepository } from "@/src/repositories/pricing.repository";
import type { SavePricingPieceBody } from "@/src/types/pricing";

const NUMBER_FIELDS = [
  "product_cost", "materials_cost", "packaging_cost", "inbound_freight", "other_cost", "loss_pct",
  "fixed_monthly", "units_per_month", "shipping_subsidy", "order_fixed_fee", "items_per_order",
  "tax_pct", "payment_pct", "installment_pct", "platform_pct", "marketing_pct", "returns_pct",
  "promo_pct", "affiliate_share_pct", "coupon_pct", "commission_pct", "margin_pct", "sale_price",
] as const;

/** Valida o corpo do POST; devolve a mensagem de erro ou null. */
function invalidBody(body: SavePricingPieceBody | null): string | null {
  const piece = body?.piece;
  const fabrics = body?.fabrics;
  if (!piece || !UUID_RE.test(String(piece.id))) return "Peça inválida.";
  if (typeof piece.name !== "string" || piece.name.length > 120) return "Nome da peça inválido.";
  if (typeof piece.collection !== "string" || piece.collection.length > 80) return "Coleção inválida.";
  if (typeof piece.round_90 !== "boolean") return "Arredondamento inválido.";
  if (!NUMBER_FIELDS.every((field) => validNumber(piece[field]))) return "Algum valor da peça está inválido.";
  if (piece.category_id !== null && !UUID_RE.test(String(piece.category_id))) return "Categoria inválida.";
  if (!Array.isArray(piece.nuvemshop_ids) || piece.nuvemshop_ids.length > 100 || !piece.nuvemshop_ids.every((id) => Number.isSafeInteger(id) && id > 0)) {
    return "Produto da loja inválido.";
  }
  if (!Array.isArray(fabrics) || fabrics.length > 50) return "Lista de tecidos inválida.";
  const fabricOk = (f: SavePricingPieceBody["fabrics"][number]) => UUID_RE.test(String(f?.fabric_id)) && validNumber(f.meters_per_piece);
  if (!fabrics.every(fabricOk)) return "Algum tecido está inválido.";
  return null;
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    return Response.json({ data: await new PricingRepository().listPieces() });
  } catch (err) {
    console.error("GET /api/admin/pricing-pieces error:", err);
    return Response.json({ error: getErrorMessage(err, "Erro ao carregar as peças") }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  let body: SavePricingPieceBody | null;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Requisição inválida." }, { status: 400 });
  }
  const invalid = invalidBody(body);
  if (invalid || !body) return Response.json({ error: invalid ?? "Requisição inválida." }, { status: 400 });

  try {
    const id = await new PricingRepository().savePiece(body);
    return Response.json({ data: { id } });
  } catch (err) {
    console.error("POST /api/admin/pricing-pieces error:", err);
    return Response.json({ error: getErrorMessage(err, "Erro ao salvar a peça") }, { status: 500 });
  }
}

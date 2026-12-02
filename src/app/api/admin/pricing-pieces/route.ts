import { getAuthenticatedAdmin } from "@/src/lib/auth/session";
import { getErrorMessage } from "@/src/lib/utils";
import { PricingRepository } from "@/src/repositories/pricing.repository";
import type { SavePricingPieceBody } from "@/src/types/pricing";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NUMBER_FIELDS = [
  "product_cost", "materials_cost", "packaging_cost", "inbound_freight", "other_cost", "loss_pct",
  "fixed_monthly", "units_per_month", "shipping_subsidy", "order_fixed_fee", "items_per_order",
  "tax_pct", "payment_pct", "installment_pct", "platform_pct", "marketing_pct", "returns_pct",
  "promo_pct", "affiliate_share_pct", "coupon_pct", "commission_pct", "margin_pct",
] as const;

const validNumber = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e9;

async function requireAdmin(): Promise<Response | null> {
  const { data: admin, error } = await getAuthenticatedAdmin();
  if (admin && !error) return null;
  const status = error === "Forbidden: admin access required" ? 403 : 401;
  return Response.json({ error: error ?? "Unauthorized" }, { status });
}

/** Valida o corpo do POST; devolve a mensagem de erro ou null. */
function invalidBody(body: SavePricingPieceBody | null): string | null {
  const piece = body?.piece;
  const fabrics = body?.fabrics;
  if (!piece || !UUID_RE.test(String(piece.id))) return "Peça inválida.";
  if (typeof piece.name !== "string" || piece.name.length > 120) return "Nome da peça inválido.";
  if (typeof piece.collection !== "string" || piece.collection.length > 80) return "Coleção inválida.";
  if (typeof piece.round_90 !== "boolean") return "Arredondamento inválido.";
  if (!NUMBER_FIELDS.every((field) => validNumber(piece[field]))) return "Algum valor da peça está inválido.";
  if (!Array.isArray(fabrics) || fabrics.length > 50) return "Lista de tecidos inválida.";
  const fabricOk = (f: SavePricingPieceBody["fabrics"][number]) =>
    UUID_RE.test(String(f.id)) &&
    typeof f.name === "string" &&
    f.name.length <= 120 &&
    [f.fabric_paid, f.fabric_meters, f.fabric_per_piece].every(validNumber);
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

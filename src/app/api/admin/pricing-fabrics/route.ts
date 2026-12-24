import { getErrorMessage } from "@/src/lib/utils";
import { requireAdmin, UUID_RE, validNumber } from "@/src/lib/pricingApi";
import { PricingRepository } from "@/src/repositories/pricing.repository";
import type { SavePricingFabricBody } from "@/src/types/pricing";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    return Response.json({ data: await new PricingRepository().listFabrics() });
  } catch (err) {
    console.error("GET /api/admin/pricing-fabrics error:", err);
    return Response.json({ error: getErrorMessage(err, "Erro ao carregar os tecidos") }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  let body: SavePricingFabricBody | null;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Requisição inválida." }, { status: 400 });
  }
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!body || !UUID_RE.test(String(body.id)) || !name || name.length > 120 || ![body.paid, body.meters, body.width].every(validNumber)) {
    return Response.json({ error: "Confira o nome e os valores do tecido." }, { status: 400 });
  }

  try {
    const { id, paid, meters, width } = body;
    return Response.json({ data: await new PricingRepository().saveFabric({ id, name, paid, meters, width }) });
  } catch (err) {
    console.error("POST /api/admin/pricing-fabrics error:", err);
    return Response.json({ error: getErrorMessage(err, "Erro ao salvar o tecido") }, { status: 500 });
  }
}

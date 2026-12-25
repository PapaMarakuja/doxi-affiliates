import { categoryProblem, getErrorMessage } from "@/src/lib/utils";
import { requireAdmin, UUID_RE } from "@/src/lib/pricingApi";
import { PricingRepository } from "@/src/repositories/pricing.repository";
import type { SavePricingCategoryBody } from "@/src/types/pricing";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    return Response.json({ data: await new PricingRepository().listCategories() });
  } catch (err) {
    console.error("GET /api/admin/pricing-categories error:", err);
    return Response.json({ error: getErrorMessage(err, "Erro ao carregar as categorias") }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  let body: SavePricingCategoryBody | null;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Requisição inválida." }, { status: 400 });
  }
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const parentOk = body?.parent_id === null || UUID_RE.test(String(body?.parent_id));
  if (!body || !UUID_RE.test(String(body.id)) || !parentOk || name.length > 60) {
    return Response.json({ error: "Confira o nome da categoria." }, { status: 400 });
  }

  try {
    const repository = new PricingRepository();
    const category: SavePricingCategoryBody = { id: body.id, parent_id: body.parent_id, name };
    const problem = categoryProblem(await repository.listCategories(), category);
    if (problem) return Response.json({ error: problem }, { status: 400 });
    return Response.json({ data: await repository.saveCategory(category) });
  } catch (err) {
    console.error("POST /api/admin/pricing-categories error:", err);
    return Response.json({ error: getErrorMessage(err, "Erro ao salvar a categoria") }, { status: 500 });
  }
}

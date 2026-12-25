import { getErrorMessage } from "@/src/lib/utils";
import { requireAdmin } from "@/src/lib/pricingApi";
import { NuvemshopService } from "@/src/services/nuvemshop.service";

/** Produtos da loja pra importar na calculadora. Só lê: nada muda na Nuvemshop. */
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    return Response.json({ data: await new NuvemshopService().getCatalog() });
  } catch (err) {
    console.error("GET /api/admin/nuvemshop-products error:", err);
    return Response.json({ error: getErrorMessage(err, "Erro ao buscar os produtos da loja") }, { status: 502 });
  }
}

import { getAuthenticatedAdmin } from "@/src/lib/auth/session";
import { getErrorMessage } from "@/src/lib/utils";
import {
  RestockSubscriptionRepository,
  groupRestockSubscriptions,
  type CatalogProduct,
} from "@/src/repositories/restockSubscription.repository";
import { NuvemshopService } from "@/src/services/nuvemshop.service";

/** Fills name/link/thumb from Nuvemshop for products the order sync never saw (never sold) or saved without image. */
async function completeCatalog(productIds: number[], catalog: CatalogProduct[]): Promise<CatalogProduct[]> {
  const byId = new Map(catalog.map((p) => [p.external_product_id, p]));
  const missing = [...new Set(productIds.map(String))].filter((id) => !byId.get(id)?.name || !byId.get(id)?.image_url);
  if (missing.length === 0) return catalog;

  // shortcut: one request per product, fine for a few dozen; batch via the catalog listing if this list grows
  const service = new NuvemshopService();
  const infos = await Promise.all(missing.map((id) => service.getProductInfo(id)));
  missing.forEach((id, i) => {
    const info = infos[i];
    if (!info) return;
    const known = byId.get(id);
    byId.set(id, {
      external_product_id: id,
      name: known?.name || info.name,
      url: known?.url ?? info.url,
      image_url: known?.image_url ?? info.image_url,
    });
  });
  return [...byId.values()];
}

export async function GET() {
  const { data: admin, error: adminError } = await getAuthenticatedAdmin();
  if (adminError || !admin) {
    const status = adminError === "Forbidden: admin access required" ? 403 : 401;
    return Response.json({ error: adminError ?? "Unauthorized" }, { status });
  }

  try {
    const repo = new RestockSubscriptionRepository();
    const rows = await repo.listAll();
    // Names/links are a bonus: the list still works if the catalog lookup fails.
    const catalog = await repo.listProducts(rows.map((r) => r.product_id)).catch((err) => {
      console.error("GET /api/admin/restock-subscriptions catalog error:", err);
      return [];
    });
    const productIds = rows.map((r) => r.product_id);
    const fullCatalog = await completeCatalog(productIds, catalog).catch((err) => {
      console.error("GET /api/admin/restock-subscriptions nuvemshop error:", err);
      return catalog;
    });
    const overview = groupRestockSubscriptions(rows, fullCatalog);
    // The grade only trims the chart: without it the chart falls back to XP → XG.
    const grades = await new NuvemshopService()
      .getProductGrades(overview.products.map((p) => String(p.product_id)))
      .catch((err) => {
        console.error("GET /api/admin/restock-subscriptions grades error:", err);
        return new Map<string, string[]>();
      });
    for (const product of overview.products) product.grade = grades.get(String(product.product_id)) ?? [];
    return Response.json({ data: overview });
  } catch (err) {
    console.error("GET /api/admin/restock-subscriptions error:", err);
    return Response.json({ error: getErrorMessage(err, "Erro ao carregar notificações") }, { status: 500 });
  }
}

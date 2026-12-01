import { getAuthenticatedAdmin } from "@/src/lib/auth/session";
import { getErrorMessage } from "@/src/lib/utils";
import { groupShippingOrders } from "@/src/lib/shipping";
import { NuvemshopService } from "@/src/services/nuvemshop.service";

// Lê direto da Nuvemshop: o status de envio não é sincronizado no Supabase (o sync só traz pedidos de afiliados).
export async function GET() {
  const { data: admin, error: adminError } = await getAuthenticatedAdmin();
  if (adminError || !admin) {
    const status = adminError === "Forbidden: admin access required" ? 403 : 401;
    return Response.json({ error: adminError ?? "Unauthorized" }, { status });
  }

  try {
    const service = new NuvemshopService();
    const [unpacked, unfulfilled] = await Promise.all([
      service.getOpenPaidOrdersByShipping("unpacked"),
      service.getOpenPaidOrdersByShipping("unfulfilled"),
    ]);
    const overview = groupShippingOrders({ unpacked, unfulfilled });
    // The grade only trims the chart: without it the chart falls back to XP → XG.
    const grades = await service.getProductGrades(overview.products.map((p) => p.product_id)).catch((err) => {
      console.error("GET /api/admin/expedicao grades error:", err);
      return new Map<string, string[]>();
    });
    for (const product of overview.products) product.grade = grades.get(product.product_id) ?? [];
    return Response.json({ data: overview });
  } catch (err) {
    console.error("GET /api/admin/expedicao error:", err);
    return Response.json({ error: getErrorMessage(err, "Erro ao carregar pedidos da Nuvemshop") }, { status: 500 });
  }
}

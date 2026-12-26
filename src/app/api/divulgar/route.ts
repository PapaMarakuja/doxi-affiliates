import { getAuthenticatedAffiliate, getAuthenticatedProfile } from "@/src/lib/auth/session";
import { getErrorMessage, getFeaturedCoupon } from "@/src/lib/utils";
import { AffiliateService } from "@/src/services/affiliate.service";
import { ShowcaseService } from "@/src/services/showcase.service";
import type { ShowcaseData } from "@/src/types";

/** GET /api/divulgar: produtos em estoque pra divulgar e o cupom do afiliado logado. */
export async function GET() {
  const { data: session } = await getAuthenticatedProfile();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { data: affiliate } = await getAuthenticatedAffiliate();
    const [products, coupons] = await Promise.all([
      new ShowcaseService().getProducts(),
      affiliate ? new AffiliateService().getAffiliateCoupons(affiliate.id) : [],
    ]);
    const coupon = getFeaturedCoupon(coupons);
    const data: ShowcaseData = {
      products,
      coupon: coupon && { code: coupon.code, discount_percentage: coupon.discount_percentage },
    };
    return Response.json({ data });
  } catch (err) {
    console.error("GET /api/divulgar error:", err);
    return Response.json({ error: getErrorMessage(err, "Erro ao buscar os produtos da loja") }, { status: 502 });
  }
}

import { getAuthenticatedAffiliate } from "@/src/lib/auth/session";
import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import { getAffiliateDataStartDate, getOrderItemName } from "@/src/lib/utils";
import { sumCommissions } from "@/src/lib/commission";
import { CommissionRepository } from "@/src/repositories/commission.repository";
import type { OrderWithItems } from "@/src/types/orders";
import { selectAll } from "@/src/lib/supabase/selectAll";
import { CashbackRepository } from "@/src/repositories/cashback.repository";

export async function GET(request: Request) {
  const { data: affiliate, error: authError } = await getAuthenticatedAffiliate();

  if (authError || !affiliate) {
    return Response.json({ error: authError ?? "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const affiliateDataStartDate = getAffiliateDataStartDate(affiliate.created_at);

    // Buscar os IDs dos cupons do afiliado
    const { data: coupons } = await supabase
      .from("coupons")
      .select("id")
      .eq("affiliate_id", affiliate.id);

    const couponIds = coupons?.map((c) => c.id) || [];

    if (couponIds.length === 0) {
      return Response.json({
        data: {
          sales: [],
          stats: {
            totalCommissions: 0,
            pendingCommissions: 0,
            totalConversions: 0,
          },
        },
      });
    }

    // Buscar as orders e os order_items aninhados
    const { data: ordersData, error: ordersError } = await selectAll((from, to) => {
      let ordersQuery = supabase
        .from("orders")
        .select(`
          id,
          external_order_id,
          created_at,
          financial_status,
          total_amount,
          total_discounts,
          shipping_cost,
          cancelled_at,
          order_items (
            product_name,
            variant_label,
            products ( name ),
            quantity
          )
        `)
        .in("coupon_id", couponIds);

      if (affiliateDataStartDate) {
        ordersQuery = ordersQuery.gte("created_at", affiliateDataStartDate);
      }
      return ordersQuery.order("created_at", { ascending: false }).order("id").range(from, to);
    });

    if (ordersError) {
      throw new Error(ordersError);
    }

    const cashback = await new CashbackRepository().getByOrders((ordersData || []).map((o) => o.external_order_id));
    const commissions = await new CommissionRepository().getCommissions(affiliate.id);
    const byOrder = new Map(commissions.map((c) => [c.order_id, c]));
    const now = new Date();
    const totals = sumCommissions(commissions, now);

    // Without generated DB types, supabase-js types the many-to-one `products` embed as an array (it is an object at runtime).
    const sales = ((ordersData || []) as unknown as OrderWithItems[]).map((o) => {
      const source = byOrder.get(o.id);
      const isLiberated = o.financial_status === "paid" && !!source && new Date(source.releases_at) <= now;
      // Sync maps "cancelled before payment" to unpaid; show it as cancelled with no earnings instead of "Aguardando Pagamento".
      const isCancelledUnpaid = !!o.cancelled_at && o.financial_status === "unpaid";

      return {
        id: o.external_order_id || o.id,
        created_at: o.created_at,
        commission: isCancelledUnpaid || o.financial_status === "refunded" ? 0 : parseFloat((source?.commission ?? 0).toFixed(2)),
        status: isCancelledUnpaid ? "voided" : o.financial_status,
        isLiberated,
        // Só o usado: o que o cliente ganhou ou avaliou fica entre ele e a loja
        cashbackUsed: cashback.get(String(o.external_order_id))?.used ?? 0,
        items: (o.order_items || []).map((item) => ({
          product_name: getOrderItemName(item),
          quantity: item.quantity,
        })),
      };
    });

    return Response.json({
      data: {
        sales,
        stats: {
          totalCommissions: totals.total,
          pendingCommissions: totals.pending,
          totalConversions: sales.filter((sale) => sale.status === "paid").length,
        },
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return Response.json({ error: message }, { status: 500 });
  }
}

import type { NuvemshopOrder } from "@/src/types/nuvemshopOrder";
import type { PendingShippingStatus, ShippingOverview, ShippingProductSummary } from "@/src/types/shipping";
import { sizeOf } from "@/src/lib/utils";

/** Groups the line items of not-yet-shipped orders by product and size. Pure function. */
export function groupShippingOrders(ordersByStatus: Record<PendingShippingStatus, NuvemshopOrder[]>): ShippingOverview {
  const products = new Map<string, ShippingProductSummary & { orderIds: Set<number> }>();
  let pieces = 0;

  for (const status of ["unpacked", "unfulfilled"] as const) {
    for (const order of ordersByStatus[status]) {
      for (const item of order.products ?? []) {
        const id = item.product_id ? String(item.product_id) : item.name_without_variants || item.name;
        const product = products.get(id) ?? {
          product_id: id,
          name: item.name_without_variants || item.name,
          image_url: item.image?.src ?? null,
          grade: [],
          unpacked: 0,
          unfulfilled: 0,
          total: 0,
          orders: 0,
          sizes: [],
          orderIds: new Set<number>(),
        };
        const size = sizeOf(item.variant_values?.length ? item.variant_values : item.name.match(/\(([^)]+)\)\s*$/)?.[1] ?? "—");
        let row = product.sizes.find((s) => s.size === size);
        if (!row) {
          row = { size, unpacked: 0, unfulfilled: 0 };
          product.sizes.push(row);
        }
        row[status] += item.quantity;
        product[status] += item.quantity;
        product.total += item.quantity;
        product.image_url ??= item.image?.src ?? null;
        product.orderIds.add(order.id);
        pieces += item.quantity;
        products.set(id, product);
      }
    }
  }

  return {
    orders: { unpacked: ordersByStatus.unpacked.length, unfulfilled: ordersByStatus.unfulfilled.length },
    pieces,
    products: [...products.values()]
      .map(({ orderIds, ...p }) => ({ ...p, orders: orderIds.size }))
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "pt-BR")),
  };
}

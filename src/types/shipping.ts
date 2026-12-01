// ── API DTOs (GET /api/admin/expedicao) — pedidos pagos e abertos da Nuvemshop ainda não enviados ──

/** "unpacked" = Por embalar; "unfulfilled" = Por enviar (filtros de shipping_status da Nuvemshop). */
export type PendingShippingStatus = "unpacked" | "unfulfilled";

export interface ShippingSizeSummary {
  size: string;
  unpacked: number;
  unfulfilled: number;
}

export interface ShippingProductSummary {
  product_id: string;
  name: string;
  image_url: string | null;
  /** Sizes the product offers (XP → XG); empty when unknown. */
  grade: string[];
  /** Peças (soma das quantidades) em pedidos por embalar / por enviar. */
  unpacked: number;
  unfulfilled: number;
  total: number;
  orders: number;
  sizes: ShippingSizeSummary[];
}

export interface ShippingOverview {
  orders: { unpacked: number; unfulfilled: number };
  pieces: number;
  products: ShippingProductSummary[];
}

/** Row of `pricing_pieces` (calculadora de preços, admin). Mirrors the DB schema; R$ and % (6 = 6%). */
export interface PricingPiece {
  id: string; // uuid
  name: string;
  collection: string; // ex.: "Verão 2026"; '' = sem coleção
  product_cost: number; // numeric(12,2)
  materials_cost: number;
  packaging_cost: number;
  inbound_freight: number;
  other_cost: number;
  loss_pct: number; // numeric(6,2)
  fixed_monthly: number;
  units_per_month: number;
  shipping_subsidy: number;
  order_fixed_fee: number;
  items_per_order: number;
  tax_pct: number;
  payment_pct: number;
  installment_pct: number;
  platform_pct: number;
  marketing_pct: number;
  returns_pct: number;
  promo_pct: number;
  affiliate_share_pct: number;
  coupon_pct: number;
  commission_pct: number;
  margin_pct: number;
  round_90: boolean;
  created_at: string; // timestamptz
  updated_at: string; // timestamptz
}

/** Row of `pricing_fabrics`: um tecido testado numa peça. Mirrors the DB schema. */
export interface PricingFabric {
  id: string; // uuid
  piece_id: string; // uuid → pricing_pieces.id
  name: string;
  fabric_paid: number; // numeric(12,2)
  fabric_meters: number; // numeric(12,3)
  fabric_per_piece: number; // numeric(12,3)
  position: number; // smallint
  created_at: string; // timestamptz
}

// ── API DTOs (/api/admin/pricing-pieces) ──

export type PricingPieceWithFabrics = PricingPiece & { pricing_fabrics: PricingFabric[] };

/** Corpo do POST: a peça inteira e a lista de tecidos (substitui os tecidos salvos). */
export interface SavePricingPieceBody {
  piece: Omit<PricingPiece, "created_at" | "updated_at">;
  fabrics: Pick<PricingFabric, "id" | "name" | "fabric_paid" | "fabric_meters" | "fabric_per_piece">[];
}

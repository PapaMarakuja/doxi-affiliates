/** Row of `pricing_pieces` (calculadora de preços, admin). Mirrors the DB schema; R$ and % (6 = 6%). */
export interface PricingPiece {
  id: string; // uuid
  name: string;
  collection: string; // ex.: "Verão 2026"; '' = sem coleção
  product_cost: number; // numeric(12,2), costura por peça
  materials_cost: number;
  packaging_cost: number;
  inbound_freight: number;
  other_cost: number; // corte por peça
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
  sale_price: number; // numeric(12,2), preço praticado na loja; 0 = não informado
  category_id: string | null; // uuid → pricing_categories.id; null = fora das pastas
  nuvemshop_ids: number[]; // bigint[], produtos da loja que esta roupa representa
  created_at: string; // timestamptz
  updated_at: string; // timestamptz
}

/** Row of `pricing_categories`: uma pasta de roupas. Mirrors the DB schema. */
export interface PricingCategory {
  id: string; // uuid
  parent_id: string | null; // uuid → pricing_categories.id; null = pasta principal
  name: string;
  created_at: string; // timestamptz
  updated_at: string; // timestamptz
}

/** Row of `pricing_fabric_library`: um tecido comprado, usado em quantas roupas quiser. Mirrors the DB schema. */
export interface PricingFabric {
  id: string; // uuid
  name: string;
  paid: number; // numeric(12,2), valor pago no total
  meters: number; // numeric(12,3), metros comprados
  width: number; // numeric(12,3), largura do rolo em metros; 0 = não informada
  created_at: string; // timestamptz
  updated_at: string; // timestamptz
}

/** Row of `pricing_piece_fabrics`: um tecido marcado em uma roupa. Mirrors the DB schema. */
export interface PricingPieceFabric {
  piece_id: string; // uuid → pricing_pieces.id
  fabric_id: string; // uuid → pricing_fabric_library.id
  meters_per_piece: number; // numeric(12,3)
}

// ── API DTOs (/api/admin/pricing-pieces e /api/admin/pricing-fabrics) ──

export type PricingPieceWithFabrics = PricingPiece & { pricing_piece_fabrics: PricingPieceFabric[] };

/** Corpo do POST: a roupa inteira e os tecidos marcados nela (substitui os marcados antes). */
export interface SavePricingPieceBody {
  piece: Omit<PricingPiece, "created_at" | "updated_at">;
  fabrics: Omit<PricingPieceFabric, "piece_id">[];
}

export type SavePricingCategoryBody = Omit<PricingCategory, "created_at" | "updated_at">;

/** Produto da Nuvemshop na tela de importar. */
export interface StoreProduct {
  id: number;
  name: string;
  price: number; // R$, preço cheio
  published: boolean;
  image_url: string | null;
  category_path: string[]; // pastas da loja, da principal até a do produto
}

export type SavePricingFabricBody = Omit<PricingFabric, "created_at" | "updated_at">;

import {
  faBuilding,
  faPercent,
  faShirt,
  faTags,
  faTruckFast,
  type IconDefinition,
} from "@fortawesome/free-solid-svg-icons";
import type { PricingCategory, PricingFabric, PricingPiece, PricingPieceWithFabrics, SavePricingPieceBody } from "@/src/types/pricing";
import {
  averageFabricInputs,
  categoryTrail,
  fabricCostPerPiece,
  parseCurrencyInput,
  priceForMargin,
  roundUpTo90,
  type FabricOption,
  type PricingInputs,
} from "@/src/lib/utils";

export type SharedKey = Exclude<keyof PricingInputs, keyof FabricOption>;
export type Unit = "R$" | "%" | "un" | "m";

export interface FieldDef {
  key: SharedKey;
  label: string;
  unit: Unit;
  placeholder?: string;
}

export interface GroupDef {
  title: string;
  hint: string;
  icon: IconDefinition;
  fields: FieldDef[];
}

/** Um tecido marcado na roupa e quanto dele vai em cada uma. */
export interface FabricLink {
  fabricId: string;
  meters: string;
}

/** Uma roupa em edição (salva em pricing_pieces / pricing_piece_fabrics). */
export interface PieceDraft {
  id: string;
  name: string;
  collection: string;
  values: Record<SharedKey, string>;
  links: FabricLink[];
  margin: string;
  round90: boolean;
  /** Preço praticado na loja; vazio = usa o sugerido. */
  salePrice: string;
  /** Pasta da roupa; null = fora das pastas. */
  categoryId: string | null;
  /** Produtos da Nuvemshop que esta roupa representa. */
  storeIds: number[];
}

export const PIECE_COSTS: GroupDef = {
  title: "Corte, costura e materiais",
  hint: "O que entra em cada roupa além do tecido.",
  icon: faShirt,
  fields: [
    { key: "otherCost", label: "Corte (por peça)", unit: "R$" },
    { key: "productCost", label: "Costura (por peça)", unit: "R$" },
    { key: "materialsCost", label: "Aviamentos, estampa, bordado", unit: "R$" },
    { key: "packagingCost", label: "Embalagem, tag e mimo", unit: "R$" },
    { key: "inboundFreight", label: "Frete de compra (por peça)", unit: "R$" },
    { key: "lossPct", label: "Perdas e defeitos", unit: "%", placeholder: "ex.: 3" },
  ],
};

export const STORE_COSTS: GroupDef[] = [
  {
    title: "Custos fixos do mês",
    hint: "Aluguel, salários, sistemas, contador... divididos pelas peças vendidas no mês.",
    icon: faBuilding,
    fields: [
      { key: "fixedMonthly", label: "Custos fixos mensais", unit: "R$" },
      { key: "unitsPerMonth", label: "Peças vendidas por mês", unit: "un" },
    ],
  },
  {
    title: "Por pedido",
    hint: "Custos de cada pedido, divididos pelas peças que vão nele.",
    icon: faTruckFast,
    fields: [
      { key: "shippingSubsidy", label: "Frete pago pela loja", unit: "R$" },
      { key: "orderFixedFee", label: "Taxa fixa por venda", unit: "R$" },
      { key: "itemsPerOrder", label: "Peças por pedido (média)", unit: "un" },
    ],
  },
  {
    title: "Taxas sobre a venda",
    hint: "Percentuais cobrados sobre o valor que o cliente paga.",
    icon: faPercent,
    fields: [
      { key: "taxPct", label: "Impostos (Simples)", unit: "%", placeholder: "ex.: 6" },
      { key: "paymentPct", label: "Taxa de pagamento", unit: "%", placeholder: "ex.: 4,99" },
      { key: "installmentPct", label: "Juros de parcelamento", unit: "%" },
      { key: "platformPct", label: "Taxa da plataforma", unit: "%" },
      { key: "marketingPct", label: "Marketing e anúncios", unit: "%" },
      { key: "returnsPct", label: "Devoluções e trocas", unit: "%" },
    ],
  },
  {
    title: "Descontos e afiliados",
    hint: "Quanto do preço vira desconto e comissão, na média das vendas.",
    icon: faTags,
    fields: [
      { key: "promoPct", label: "Desconto promocional médio", unit: "%" },
      { key: "affiliateSharePct", label: "Vendas com cupom de afiliado", unit: "%" },
      { key: "couponPct", label: "Desconto do cupom", unit: "%" },
      { key: "commissionPct", label: "Comissão do afiliado", unit: "%" },
    ],
  },
];

const SHARED_DEFAULTS: Record<SharedKey, string> = {
  productCost: "",
  materialsCost: "",
  packagingCost: "",
  inboundFreight: "",
  otherCost: "",
  lossPct: "",
  fixedMonthly: "",
  unitsPerMonth: "",
  shippingSubsidy: "",
  orderFixedFee: "",
  itemsPerOrder: "1",
  taxPct: "",
  paymentPct: "",
  installmentPct: "",
  platformPct: "",
  marketingPct: "",
  returnsPct: "",
  promoPct: "",
  affiliateSharePct: "",
  couponPct: "5",
  commissionPct: "5",
};

const PIECE_COST_DEFAULTS = Object.fromEntries(
  PIECE_COSTS.fields.map((f) => [f.key, SHARED_DEFAULTS[f.key]]),
) as Partial<Record<SharedKey, string>>;

const COLUMN: Record<SharedKey, keyof PricingPiece> = {
  productCost: "product_cost",
  materialsCost: "materials_cost",
  packagingCost: "packaging_cost",
  inboundFreight: "inbound_freight",
  otherCost: "other_cost",
  lossPct: "loss_pct",
  fixedMonthly: "fixed_monthly",
  unitsPerMonth: "units_per_month",
  shippingSubsidy: "shipping_subsidy",
  orderFixedFee: "order_fixed_fee",
  itemsPerOrder: "items_per_order",
  taxPct: "tax_pct",
  paymentPct: "payment_pct",
  installmentPct: "installment_pct",
  platformPct: "platform_pct",
  marketingPct: "marketing_pct",
  returnsPct: "returns_pct",
  promoPct: "promo_pct",
  affiliateSharePct: "affiliate_share_pct",
  couponPct: "coupon_pct",
  commissionPct: "commission_pct",
};

const COLUMN_KEYS = Object.keys(COLUMN) as SharedKey[];

export const toNumber = (value: string) => {
  const n = parseCurrencyInput(value);
  return Number.isFinite(n) ? n : 0;
};

/** Número do banco no campo de texto (vazio quando 0). */
export const fieldText = (value: number) => (value ? String(value).replace(".", ",") : "");

export const formatPct = (value: number) =>
  `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(value)}%`;

export const pricePerMeter = (fabric: PricingFabric) => (fabric.meters > 0 ? fabric.paid / fabric.meters : 0);

/** Roupa nova herda custos da loja, taxas e margem da `base`; tecidos e custos da peça começam vazios. */
export const newPiece = (base: PieceDraft | undefined, categoryId: string | null): PieceDraft => ({
  id: crypto.randomUUID(),
  name: "",
  collection: base?.collection ?? "",
  values: base ? { ...base.values, ...PIECE_COST_DEFAULTS } : SHARED_DEFAULTS,
  links: [],
  margin: base?.margin ?? "20",
  round90: base?.round90 ?? true,
  salePrice: "",
  categoryId,
  storeIds: [],
});

export function fromRow(row: PricingPieceWithFabrics): PieceDraft {
  return {
    id: row.id,
    name: row.name,
    collection: row.collection ?? "",
    values: Object.fromEntries(COLUMN_KEYS.map((key) => [key, fieldText(Number(row[COLUMN[key]]))])) as Record<SharedKey, string>,
    links: row.pricing_piece_fabrics.map((f) => ({ fabricId: f.fabric_id, meters: fieldText(f.meters_per_piece) })),
    margin: fieldText(Number(row.margin_pct)),
    round90: row.round_90,
    salePrice: fieldText(Number(row.sale_price)),
    categoryId: row.category_id,
    storeIds: row.nuvemshop_ids,
  };
}

export function toBody(piece: PieceDraft): SavePricingPieceBody {
  const numbers = Object.fromEntries(COLUMN_KEYS.map((key) => [COLUMN[key], toNumber(piece.values[key])])) as Omit<
    SavePricingPieceBody["piece"],
    "id" | "name" | "collection" | "margin_pct" | "round_90" | "sale_price" | "category_id" | "nuvemshop_ids"
  >;
  return {
    piece: {
      id: piece.id,
      name: piece.name.trim(),
      collection: piece.collection.trim(),
      ...numbers,
      margin_pct: toNumber(piece.margin),
      round_90: piece.round90,
      sale_price: toNumber(piece.salePrice),
      category_id: piece.categoryId,
      nuvemshop_ids: piece.storeIds,
    },
    fabrics: piece.links.map((l) => ({ fabric_id: l.fabricId, meters_per_piece: toNumber(l.meters) })),
  };
}

/** Pastas para um Select, com o caminho inteiro ("Para Dachs › Camisa") e em ordem. */
export const categoryOptions = (options: PricingCategory[], all = options) =>
  options
    .map((c) => ({ value: c.id, label: categoryTrail(all, c.id).map((t) => t.name).join(" › ") }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));

/** Assinatura do que é salvo, pra saber se há alteração pendente. */
export const snapshot = (piece: PieceDraft) => JSON.stringify(piece);

export interface PricedFabric {
  fabric: PricingFabric;
  inputs: PricingInputs;
}

export interface PiecePricing {
  average: PricingInputs;
  /** Tecidos que entram na média: os que já têm gasto por roupa. */
  priced: PricedFabric[];
  pending: number;
  raw: number | null;
  suggested: number | null;
  /** Preço praticado; 0 = não informado. */
  salePrice: number;
  /** O que vale na conta: o praticado ou, sem ele, o sugerido. */
  price: number | null;
  minimum: number | null;
  hasCost: boolean;
}

export function pricePiece(piece: PieceDraft, fabrics: PricingFabric[]): PiecePricing {
  const shared = {
    ...Object.fromEntries(COLUMN_KEYS.map((key) => [key, toNumber(piece.values[key])])),
    fabricPaid: 0,
    fabricMeters: 0,
    fabricPerPiece: 0,
  } as PricingInputs;

  // Tecido sem gasto preenchido fica fora da média: entraria com custo zero e baixaria o preço
  const priced = piece.links.flatMap((link): PricedFabric[] => {
    const fabric = fabrics.find((f) => f.id === link.fabricId);
    if (!fabric) return [];
    const option: FabricOption = { fabricPaid: fabric.paid, fabricMeters: fabric.meters, fabricPerPiece: toNumber(link.meters) };
    return fabricCostPerPiece(option) > 0 ? [{ fabric, inputs: { ...shared, ...option } }] : [];
  });

  const average = averageFabricInputs(shared, priced.map((p) => p.inputs));
  const raw = priceForMargin(average, toNumber(piece.margin));
  const suggested = raw !== null && piece.round90 ? roundUpTo90(raw) : raw;
  const salePrice = toNumber(piece.salePrice);
  return {
    average,
    priced,
    pending: piece.links.length - priced.length,
    raw,
    suggested,
    salePrice,
    price: salePrice > 0 ? salePrice : suggested,
    minimum: priceForMargin(average, 0),
    hasCost: average.fabricPaid + PIECE_COSTS.fields.reduce((sum, f) => sum + average[f.key], 0) > 0,
  };
}

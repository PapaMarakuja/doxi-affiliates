import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function returnRole(role: "admin" | "affiliate") {
  return role === "admin" ? "Administrador" : "Afiliado";
}

export function getAffiliateDataStartDate(affiliateCreatedAt: string | null | undefined): string | null {
  if (!affiliateCreatedAt) return null;
  const createdAt = new Date(affiliateCreatedAt);
  if (Number.isNaN(createdAt.getTime())) return null;

  const startOfMonth = new Date(createdAt.getFullYear(), createdAt.getMonth(), 1);
  return startOfMonth.toISOString();
}
/**
 * Link com cupom: a loja guarda o código no navegador e aplica quando o cliente põe algo no carrinho.
 * Com `productUrl` abre direto no produto (`?cupom=`); sem, abre a página inicial.
 */
export function getAffiliateLink(couponCode: string, productUrl?: string): string {
  if (!productUrl) return `https://doxiwear.com/discount/${encodeURIComponent(couponCode)}`;
  const url = new URL(productUrl);
  url.searchParams.set("cupom", couponCode);
  return url.toString();
}

/** O cupom que o afiliado divulga: ativo e, de preferência, com desconto. */
export function getFeaturedCoupon<T extends { active: boolean; discount_percentage: number | null }>(coupons: T[]): T | null {
  const active = coupons.filter((c) => c.active);
  return active.find((c) => c.discount_percentage !== null) ?? active[0] ?? null;
}

export type CaptionStyle = "friendly" | "direct" | "stories";

/** Legenda pronta. O código vai sempre escrito (o link pode se perder no caminho) e #publi identifica a propaganda. */
export function shareCaption(
  style: CaptionStyle,
  product: { name: string; price: number; url: string },
  coupon: { code: string; discount_percentage: number | null }
): string {
  const link = getAffiliateLink(coupon.code, product.url);
  const discount = coupon.discount_percentage ? ` e ganhe ${coupon.discount_percentage}% de desconto` : "";
  const offer = `Use meu cupom ${coupon.code}${discount}`;

  if (style === "stories") return `${product.name} 🐾\n${offer}\n\n#publi`;
  if (style === "direct") return `${product.name}: ${formatCurrency(product.price)}\n${offer}:\n${link}\n\n#publi`;
  return `Olha que fofura que eu achei na Doxi! 🐾\n\n${product.name}\n\n${offer}:\n${link}\n\n#publi`;
}

/** Senha aleatória com pelo menos um caractere de cada tipo. */
export function generatePassword(length = 20): string {
  const groups = ["ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz", "0123456789", "!@#$%&*"];
  const all = groups.join("");
  for (;;) {
    const random = crypto.getRandomValues(new Uint32Array(length));
    const password = Array.from(random, (n) => all[n % all.length]).join("");
    if (groups.every((group) => [...password].some((char) => group.includes(char)))) return password;
  }
}

/** Mensagem que o admin manda pro afiliado com os dados de acesso. */
export function inviteMessage(name: string, username: string, password: string, origin: string): string {
  return [
    `Oi, ${name}! 🐾 Seu acesso ao DoxiClub, o portal de afiliados da Doxi, está pronto.`,
    "Lá você vê suas vendas e comissões, pega fotos e legendas prontas para divulgar e pede seu saque.",
    `Entrar: ${origin}/login\nUsuário: ${username}\nSenha: ${password}`,
    "No primeiro acesso, complete seu e-mail, telefone e chave Pix para receber.",
  ].join("\n\n");
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
}

/** Parses a typed BRL amount ("1.234,56", "10,5", "10.50") into a number, or NaN. */
export function parseCurrencyInput(value: string): number {
  const clean = value.replace(/[^\d.,]/g, "");
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  return normalized ? Number(normalized) : NaN;
}

/**
 * Browser-only: shrinks an image to at most `maxSide` px and re-encodes it (WebP, or JPEG where the
 * browser can't encode WebP) to save Storage space. Non-images (PDF) are returned untouched.
 */
export async function compressImage(file: File, maxSide = 1600, quality = 0.8): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  let blob = await encode("image/webp");
  if (!blob || blob.type !== "image/webp") blob = await encode("image/jpeg"); // Safari antigo não gera WebP
  if (!blob || blob.size >= file.size) return file;

  const extension = blob.type === "image/webp" ? "webp" : "jpg";
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + `.${extension}`, { type: blob.type });
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat('pt-BR').format(value || 0);
}

export function formatDate(date: string | Date, includeTime: boolean = false) {
  if (!date) return "-";
  // Date-only strings (YYYY-MM-DD) parse as UTC midnight and would show the previous day in Brazil.
  const d = typeof date === "string" ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T12:00:00` : date) : date;
  if (isNaN(d.getTime())) return "-";

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'medium',
    timeStyle: includeTime ? 'short' : undefined
  }).format(d);
}

export interface OrderForCommission {
  total_amount: number;
  shipping_cost: number;
}

/**
 * Calcula a comissão de uma ordem baseada no BCC (Base de Cálculo de Comissão).
 * BCC = total_amount - shipping_cost
 * total_amount já vem líquido do desconto (Shopify current_total_price / Nuvemshop total): NÃO subtrair total_discounts de novo.
 * Comissão = BCC * (rate / 100)
 */
/** Prazo de garantia: comissão de venda paga só fica garantida após 7 dias (mesma regra da RPC de saque). */
export const COMMISSION_HOLD_DAYS = 7;

// ── Tamanhos (gráficos por tamanho) ──

export const FIXED_SIZES = ["XP", "PP", "P", "M", "G", "GG", "XG"];
export type SizePoint = { size: string } & Record<string, number | string>;

/** Pulls the size out of a variant label/values: "Rosa / M" → "M"; prefers a known size when several values exist. */
export function sizeOf(values: string[] | string): string {
  const parts = (Array.isArray(values) ? values : values.split("/")).map((v) => v.trim().toUpperCase()).filter(Boolean);
  return parts.find((p) => FIXED_SIZES.includes(p)) ?? parts[parts.length - 1] ?? "—";
}

/** Clothing sizes a product offers, in XP → XG order, from its variants values (e.g. [["Rosa", "M"], ["Rosa", "G"]]). */
export function gradeOf(variantValues: string[][]): string[] {
  const offered = new Set(variantValues.map((values) => sizeOf(values)));
  return FIXED_SIZES.filter((size) => offered.has(size));
}

/**
 * Every size of the product grade (zeros when empty) when the rows have clothing sizes; otherwise just the rows (e.g. colors).
 * Without a known grade it falls back to XP → XG. Sizes outside the grade go at the end.
 */
export function toSizePoints(
  rows: { size: string; counts: Record<string, number> }[],
  seriesKeys: string[],
  grade: string[] = []
): SizePoint[] {
  const empty = (size: string): SizePoint => ({ size, ...Object.fromEntries(seriesKeys.map((k) => [k, 0])) });
  const hasSizes = rows.some((r) => FIXED_SIZES.includes(r.size));
  const base = grade.length > 0 ? grade : FIXED_SIZES;
  const points = new Map<string, SizePoint>(hasSizes ? base.map((s) => [s, empty(s)]) : []);
  for (const row of rows) {
    const point = points.get(row.size) ?? empty(row.size);
    for (const key of seriesKeys) point[key] = Number(point[key]) + (row.counts[key] ?? 0);
    points.set(row.size, point);
  }
  return [...points.values()];
}


/** Assuntos do formulário de suporte (validados na API). */
export const SUPPORT_TOPICS: string[] = ["Comissão e vendas", "Saques", "Cupom e link", "Conta e cadastro", "Outro assunto"];

/** Dias que uma inscrição já avisada fica guardada (LGPD). Precisa bater com purgeNotified(90) do doxi-notifyme. */
export const RESTOCK_NOTIFIED_RETENTION_DAYS = 90;

export function addDays(date: string | Date, days: number): Date {
  return new Date(new Date(date).getTime() + days * 86_400_000);
}

export function isCommissionReleased(createdAt: string, now: Date = new Date()): boolean {
  return now.getTime() - new Date(createdAt).getTime() >= COMMISSION_HOLD_DAYS * 86_400_000;
}

/** "R$ X garantido · R$ Y a confirmar" para cards de comissão. */
export function formatCommissionSplit(total: number, pending: number): string {
  if (pending <= 0) return "Tudo garantido";
  return `${formatCurrency(Math.max(total - pending, 0))} garantido · ${formatCurrency(pending)} a confirmar`;
}

export function calculateOrderCommission(order: OrderForCommission, rate: number): number {
  const bcc = order.total_amount - (order.shipping_cost || 0);
  if (bcc <= 0 || rate <= 0) return 0;
  return bcc * (rate / 100);
}

export async function copyToClipboard(text: string, onSuccess?: () => void, onError?: (err: unknown) => void) {
  try {
    await navigator.clipboard.writeText(text);
    if (onSuccess) onSuccess();
  } catch (err) {
    console.error("[copyToClipboard] error copying text:", err);
    if (onError) onError(err);
  }
}

export function scrollToElement(target: Element | null | undefined, options?: ScrollIntoViewOptions): void {
  if (!target) return;
  try {
    target.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : (options?.behavior ?? "smooth"),
      block: options?.block ?? "start",
      inline: options?.inline ?? "nearest",
    });
  } catch {
    target.scrollIntoView();
  }
}

export function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

/** Display name of an order item: linked product name (or legacy snapshot) + variant, e.g. "Pijama X (M)". */
export function getOrderItemName(item: {
  product_name: string | null;
  variant_label: string | null;
  products: { name: string } | null;
}): string {
  const name = item.products?.name ?? item.product_name ?? "Produto removido";
  return item.variant_label ? `${name} (${item.variant_label})` : name;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** "Coleções & Cia" → "colecoes-cia". */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Todas as palavras da busca aparecem no texto, em qualquer ordem, sem ligar pra acento nem maiúscula. */
export function matchesSearch(text: string, search: string): boolean {
  const target = slugify(text);
  return slugify(search).split("-").every((word) => target.includes(word));
}

// ── Categorias (pastas) ──

interface CategoryNode {
  id: string;
  parent_id: string | null;
  name: string;
}

/** Da pasta principal até a pasta `id`. Vazio quando ela não existe. */
export function categoryTrail<T extends CategoryNode>(categories: T[], id: string | null): T[] {
  const trail: T[] = [];
  let current = categories.find((c) => c.id === id);
  while (current && !trail.includes(current)) {
    trail.unshift(current);
    const parentId = current.parent_id;
    current = categories.find((c) => c.id === parentId);
  }
  return trail;
}

/** Endereço (slugs) → pastas abertas; null quando alguma não existe. */
export function resolveCategoryPath<T extends CategoryNode>(categories: T[], slugs: string[]): T[] | null {
  const trail: T[] = [];
  for (const slug of slugs) {
    const parentId = trail.at(-1)?.id ?? null;
    const next = categories.find((c) => c.parent_id === parentId && slugify(c.name) === slug);
    if (!next) return null;
    trail.push(next);
  }
  return trail;
}

/** A pasta e tudo que está dentro dela. */
export function categoryBranch<T extends CategoryNode>(categories: T[], id: string): Set<string> {
  return new Set(categories.filter((c) => categoryTrail(categories, c.id).some((t) => t.id === id)).map((c) => c.id));
}

/** Problema de gravar esta pasta entre as que já existem, ou null. */
export function categoryProblem<T extends CategoryNode>(categories: T[], category: CategoryNode): string | null {
  const slug = slugify(category.name);
  if (!slug) return "Dê um nome com letras ou números pra categoria.";
  if (category.parent_id && !categories.some((c) => c.id === category.parent_id)) return "A categoria de cima não existe mais.";
  if (category.parent_id && categoryBranch(categories, category.id).has(category.parent_id)) return "Uma categoria não pode ficar dentro dela mesma.";
  const twin = categories.some((c) => c.id !== category.id && c.parent_id === category.parent_id && slugify(c.name) === slug);
  return twin ? "Já existe uma categoria com esse nome aqui." : null;
}

interface StoreCategoryNode {
  id: number;
  name: string;
  parent: number;
}

/**
 * Pasta de um produto da loja, que costuma ter várias categorias: vale a subcategoria de tipo (ex.: Para Dachs › Camisa),
 * depois a de coleção e só então uma principal (Novidades, Bazar...).
 */
export function storeCategoryPath(own: number[], all: StoreCategoryNode[]): string[] {
  const nodes = own.flatMap((id) => all.find((c) => c.id === id) ?? []);
  const parentOf = (node: StoreCategoryNode) => all.find((c) => c.id === node.parent);
  const children = nodes.filter(parentOf);
  const chosen = children.find((c) => slugify(parentOf(c)?.name ?? "") !== "colecoes") ?? children[0] ?? nodes[0];
  if (!chosen) return [];
  const parent = parentOf(chosen);
  return parent ? [parent.name, chosen.name] : [chosen.name];
}

// ── Calculadora de preços (admin) ──

/** Valores em R$ por peça/pedido/mês e percentuais em % (ex.: 6 = 6%). */
export interface PricingInputs {
  fabricPaid: number;       // valor pago no tecido (rolo/corte)
  fabricMeters: number;     // metros comprados por esse valor
  fabricPerPiece: number;   // metros de tecido gastos em uma peça
  productCost: number;      // costura por peça
  materialsCost: number;    // aviamentos, estampa, bordado
  packagingCost: number;    // embalagem, tag, mimo
  inboundFreight: number;   // frete de compra rateado por peça
  otherCost: number;        // corte por peça
  lossPct: number;          // perdas e defeitos, sobre o custo da peça
  fixedMonthly: number;     // custos fixos do mês
  unitsPerMonth: number;    // peças vendidas por mês (rateio dos fixos)
  shippingSubsidy: number;  // frete pago pela loja, por pedido
  orderFixedFee: number;    // taxa fixa por transação, por pedido
  itemsPerOrder: number;    // peças por pedido (rateio do que é por pedido)
  taxPct: number;           // impostos sobre a venda
  paymentPct: number;       // taxa do meio de pagamento
  installmentPct: number;   // juros de parcelamento absorvidos
  platformPct: number;      // taxa da plataforma
  marketingPct: number;     // anúncios / marketing
  returnsPct: number;       // devoluções, trocas e chargebacks
  promoPct: number;         // desconto promocional médio
  affiliateSharePct: number; // % das vendas com cupom de afiliado
  couponPct: number;        // desconto do cupom
  commissionPct: number;    // comissão do afiliado (sobre o valor com desconto)
}

export interface PricingBreakdownItem {
  key: string;
  label: string;
  value: number; // R$ dentro do preço de venda
}

export interface PricingAnalysis {
  price: number;
  received: number;     // o que entra depois dos descontos
  unitCost: number;     // custo total por peça (peça + perdas + fixos + por pedido)
  profit: number;
  marginPct: number;    // lucro sobre o recebido
  markup: number;       // preço / custo
  breakdown: PricingBreakdownItem[]; // soma = preço
  breakEvenUnits: number | null; // peças/mês para pagar os fixos
}

const pct = (v: number) => (Number.isFinite(v) ? v : 0) / 100;
const num = (v: number) => (Number.isFinite(v) ? v : 0);

/** Custo do tecido em uma peça: preço do metro × metros gastos. */
export function fabricCostPerPiece(i: Pick<PricingInputs, "fabricPaid" | "fabricMeters" | "fabricPerPiece">): number {
  return num(i.fabricMeters) > 0 ? (num(i.fabricPaid) / num(i.fabricMeters)) * num(i.fabricPerPiece) : 0;
}

function pricingFactors(i: PricingInputs) {
  const pieceCost = fabricCostPerPiece(i) + num(i.productCost) + num(i.materialsCost) + num(i.packagingCost) + num(i.inboundFreight) + num(i.otherCost);
  const loss = pieceCost * pct(i.lossPct);
  const fixedPerUnit = num(i.unitsPerMonth) > 0 ? num(i.fixedMonthly) / num(i.unitsPerMonth) : 0;
  const perOrder = (num(i.shippingSubsidy) + num(i.orderFixedFee)) / Math.max(1, num(i.itemsPerOrder));
  const affiliateShare = pct(i.affiliateSharePct);
  return {
    pieceCost,
    loss,
    fixedPerUnit,
    perOrder,
    unitCost: pieceCost + loss + fixedPerUnit + perOrder,
    discount: pct(i.promoPct) + affiliateShare * pct(i.couponPct), // fração do preço que vira desconto
    feesOnReceived: pct(i.taxPct) + pct(i.paymentPct) + pct(i.installmentPct) + pct(i.platformPct) + pct(i.marketingPct) + pct(i.returnsPct),
    commission: affiliateShare * pct(i.commissionPct) * (1 - pct(i.promoPct) - pct(i.couponPct)), // fração do preço
  };
}

/** Preço que deixa `marginPct` de lucro sobre o recebido; null quando taxas+descontos+margem passam de 100%. */
export function priceForMargin(i: PricingInputs, marginPct: number): number | null {
  const f = pricingFactors(i);
  const divisor = (1 - f.discount) * (1 - f.feesOnReceived - pct(marginPct)) - f.commission;
  if (divisor <= 0 || f.unitCost <= 0) return null;
  return f.unitCost / divisor;
}

/** Arredonda para cima no próximo ",90" (87,30 → 87,90; 87,95 → 88,90). */
export function roundUpTo90(price: number): number {
  return Math.round((Math.ceil(price + 0.1) - 0.1) * 100) / 100;
}

export function analyzePrice(i: PricingInputs, price: number): PricingAnalysis {
  const f = pricingFactors(i);
  const received = price * (1 - f.discount);
  const r = (share: number) => received * pct(share);
  const commission = price * f.commission;
  const fees = received * f.feesOnReceived;
  const profit = received - fees - commission - f.unitCost;
  const contribution = profit + f.fixedPerUnit; // antes de ratear os fixos
  return {
    price,
    received,
    unitCost: f.unitCost,
    profit,
    marginPct: received > 0 ? (profit / received) * 100 : 0,
    markup: f.unitCost > 0 ? price / f.unitCost : 0,
    breakEvenUnits: num(i.fixedMonthly) > 0 && contribution > 0 ? Math.ceil(num(i.fixedMonthly) / contribution) : null,
    breakdown: [
      { key: "piece", label: "Tecido, mão de obra e materiais", value: f.pieceCost },
      { key: "loss", label: "Perdas e defeitos", value: f.loss },
      { key: "fixed", label: "Custos fixos rateados", value: f.fixedPerUnit },
      { key: "order", label: "Frete e taxa por pedido", value: f.perOrder },
      { key: "tax", label: "Impostos", value: r(i.taxPct) },
      { key: "payment", label: "Pagamento e parcelamento", value: r(i.paymentPct) + r(i.installmentPct) },
      { key: "platform", label: "Plataforma", value: r(i.platformPct) },
      { key: "marketing", label: "Marketing", value: r(i.marketingPct) },
      { key: "returns", label: "Devoluções e trocas", value: r(i.returnsPct) },
      { key: "discount", label: "Descontos e cupons", value: price * f.discount },
      { key: "commission", label: "Comissão de afiliados", value: commission },
      { key: "profit", label: "Lucro", value: profit },
    ],
  };
}

/** Um tecido testado para a mesma peça (os outros custos são os da peça). */
export interface FabricOption {
  fabricPaid: number;
  fabricMeters: number;
  fabricPerPiece: number;
}

/**
 * Entradas da peça com o tecido no custo médio entre as opções. Como o preço é proporcional ao custo,
 * o preço dessa média é igual à média dos preços de cada tecido.
 */
export function averageFabricInputs(shared: PricingInputs, fabrics: FabricOption[]): PricingInputs {
  const avg = fabrics.length ? fabrics.reduce((sum, f) => sum + fabricCostPerPiece(f), 0) / fabrics.length : 0;
  return { ...shared, fabricPaid: avg, fabricMeters: 1, fabricPerPiece: 1 };
}

// ── Estimativa de tecido por peça (calculadora) ──

export interface DogSize {
  size: string;
  length: number; // comprimento do dorso, cm
  chest: number;  // volta do tórax, cm
  neck: number;   // volta do pescoço, cm
}

/** Tabela de https://doxiwear.com/guia-de-medidas/ (mudou lá, mudar aqui). */
export const DOG_SIZES: DogSize[] = [
  { size: "XP", length: 30, chest: 30, neck: 18 },
  { size: "PP", length: 34, chest: 34, neck: 21 },
  { size: "P", length: 38, chest: 40, neck: 25 },
  { size: "M", length: 42, chest: 45, neck: 29 },
  { size: "G", length: 46, chest: 52, neck: 33 },
  { size: "GG", length: 50, chest: 60, neck: 38 },
  { size: "XG", length: 54, chest: 68, neck: 42 },
];

export interface FabricPart {
  name: string;
  used: number;  // cm² que viram roupa
  scrap: number; // cm² de retalho
}

export interface FabricEstimate {
  parts: FabricPart[];
  total: number;    // cm² (usado + retalho)
  scrap: number;    // cm²
  scrapPct: number; // retalho sobre o total
  meters: number;   // metros corridos do rolo; 0 sem largura
}

const SEAM_CM = 3; // costura/bainha somada à largura e à altura de cada molde

/**
 * Tecido médio de uma peça nos tamanhos dados. Cada molde ocupa um retângulo do tecido e `fill` é a parte dele
 * que vira roupa; o resto é retalho. `gapPct` é a sobra entre os moldes, sobre a área dos retângulos.
 * shortcut: proporções estimadas pela guia e pelas fotos, trocar pelas medidas reais quando o PDF dos moldes aparecer.
 */
export function estimateFabric(sizes: DogSize[], withSleeves: boolean, widthMeters: number, gapPct: number): FabricEstimate {
  const molds = [
    { name: "Costas", qty: 1, fill: 0.85, width: (s: DogSize) => s.chest * 0.6, height: (s: DogSize) => s.length },
    { name: "Peito", qty: 1, fill: 0.75, width: (s: DogSize) => s.chest * 0.4, height: (s: DogSize) => s.length * 0.65 },
    { name: "Gola", qty: 1, fill: 1, width: (s: DogSize) => s.neck, height: () => 4 },
    ...(withSleeves
      ? [{ name: "Mangas (2)", qty: 2, fill: 0.75, width: (s: DogSize) => s.chest * 0.4, height: (s: DogSize) => s.length * 0.15 }]
      : []),
  ];
  const parts: FabricPart[] = molds.map(({ name, qty, fill, width, height }) => {
    const area = sizes.reduce((sum, s) => sum + qty * (width(s) + SEAM_CM) * (height(s) + SEAM_CM), 0) / Math.max(1, sizes.length);
    return { name, used: area * fill, scrap: area * (1 - fill) };
  });
  const moldsArea = parts.reduce((sum, p) => sum + p.used + p.scrap, 0);
  parts.push({ name: "Sobra entre os moldes", used: 0, scrap: moldsArea * pct(gapPct) });

  const scrap = parts.reduce((sum, p) => sum + p.scrap, 0);
  const total = moldsArea * (1 + pct(gapPct));
  return {
    parts,
    total,
    scrap,
    scrapPct: total > 0 ? (scrap / total) * 100 : 0,
    meters: num(widthMeters) > 0 ? total / 10000 / widthMeters : 0,
  };
}

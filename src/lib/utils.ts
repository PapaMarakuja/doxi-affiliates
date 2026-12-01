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
/** Nuvemshop coupon link: opening it saves the coupon in the browser and applies it on add-to-cart. */
export function getAffiliateLink(couponCode: string): string {
  return `https://doxiwear.com/discount/${encodeURIComponent(couponCode)}`;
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
      behavior: options?.behavior ?? "smooth",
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

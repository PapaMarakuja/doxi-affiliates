import type { Coupon } from "@/src/types";
import type {
  IStoreService,
  NormalizedOrder,
  NormalizedCustomer,
} from "./storeService.interface";
import type { StoreProduct } from "@/src/types/pricing";
import type {
  NuvemshopCatalogProduct,
  NuvemshopCategory,
  NuvemshopOrder,
  NuvemshopProductInfo,
  NuvemshopProductUrl,
  NuvemshopProductVariants,
  NuvemshopShowcaseProduct,
} from "@/src/types";
import { gradeOf, storeCategoryPath } from "@/src/lib/utils";

// ── Variáveis de ambiente ──────────────────────────────────────────────────
const NUVEMSHOP_USER_ID = process.env.NUVEMSHOP_USER_ID!;
const NUVEMSHOP_ACCESS_TOKEN = process.env.NUVEMSHOP_ACCESS_TOKEN!;
const NUVEMSHOP_API_URL =
  process.env.NUVEMSHOP_API_URL ?? "https://api.nuvemshop.com.br/v1";

/**
 * Serviço de integração com a API da Nuvemshop.
 *
 * Implementa IStoreService — mesmo contrato do ShopifyService.
 * O OrderSyncService é agnóstico de plataforma e depende apenas desta interface.
 *
 * TODO: Preencher mapeamentos quando a documentação da API estiver disponível:
 *  - Verificar nome exato dos campos de status de pagamento
 *  - Confirmar paginação (Link header ou campo `next`?)
 *  - Confirmar filtro de pedidos por cupom (se suportado na API)
 */
export class NuvemshopService implements IStoreService {
  readonly source = "nuvemshop" as const;

  private readonly baseUrl: string;
  private readonly headers: Record<string, string>;

  constructor() {
    this.baseUrl = `${NUVEMSHOP_API_URL}/${NUVEMSHOP_USER_ID}`;
    this.headers = {
      "Content-Type": "application/json",
      Authentication: `bearer ${NUVEMSHOP_ACCESS_TOKEN}`,
      "User-Agent": "doxi-affiliates (suporte@doxi.com.br)",
    };
  }

  // ── Fetch interno ──────────────────────────────────────────────────────────

  private async fetchFromNuvemshop<T>(
    endpoint: string
  ): Promise<{ data: T; nextPage: string | undefined }> {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      headers: this.headers,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(
        `Nuvemshop API error: ${response.status} ${response.statusText}`
      );
    }

    const data = (await response.json()) as T;

    // TODO: Confirmar como a Nuvemshop sinaliza próxima página
    // (Link header igual à Shopify, ou campo `links.next` no body?)
    const linkHeader = response.headers.get("Link");
    let nextPage: string | undefined;

    if (linkHeader) {
      const nextLink = linkHeader
        .split(",")
        .find((l) => l.includes('rel="next"'));
      if (nextLink) {
        const match = nextLink.match(/<([^>]+)>/);
        if (match) nextPage = match[1];
      }
    }

    return { data, nextPage };
  }

  // ── Normalização ───────────────────────────────────────────────────────────

  private extractDiscountCodes(order: NuvemshopOrder): string[] {
    const codes: string[] = [];

    if (Array.isArray(order.coupon)) {
      for (const item of order.coupon) {
        if (item?.code && typeof item.code === "string") {
          codes.push(item.code.trim());
        }
      }
    } else if (order.coupon && typeof order.coupon === "object" && "code" in order.coupon) {
      const single = order.coupon as { code?: string };
      if (single.code && typeof single.code === "string") {
        codes.push(single.code.trim());
      }
    }

    if (Array.isArray(order.coupons)) {
      for (const item of order.coupons) {
        if (item?.code && typeof item.code === "string") {
          codes.push(item.code.trim());
        }
      }
    }

    if (order.promotional_discount?.code && typeof order.promotional_discount.code === "string") {
      codes.push(order.promotional_discount.code.trim());
    }

    return [...new Set(codes.filter((c) => c.length > 0))];
  }

  private normalize(order: NuvemshopOrder): NormalizedOrder {
    const discountCodes = this.extractDiscountCodes(order);
    const firstDiscountCode = discountCodes[0] ?? null;

    let customer: NormalizedCustomer | null = null;
    if (order.customer) {
      const [firstName, ...rest] = (order.customer.name ?? "").split(" ");
      customer = {
        externalId: String(order.customer.id),
        email: order.customer.email ?? null,
        firstName: firstName ?? null,
        lastName: rest.join(" ") || null,
      };
    }

    return {
      externalId: String(order.id),
      source: "nuvemshop",
      createdAt: order.created_at,
      updatedAt: order.updated_at,
      cancelledAt: order.cancelled_at,
      cancelReason: order.cancel_reason,
      financialStatus: order.payment_status,
      totalPrice: order.total,
      totalDiscounts: order.discount ?? "0",
      shippingCost: parseFloat(order.shipping_cost_owner ?? "0"),
      currency: order.currency,
      firstDiscountCode,
      discountCodes,
      lineItems: (order.products ?? []).map((p) => ({
        externalProductId: p.product_id ? String(p.product_id) : null,
        productName: p.name_without_variants || p.name,
        variantLabel: p.variant_values?.length ? p.variant_values.join(" / ") : null,
        imageUrl: p.image?.src ?? null,
        quantity: p.quantity,
        // Guard: Nuvemshop may return null for price when it lives on the variant.
        // Fall back to "0" to avoid DB NOT NULL violations.
        price: p.price ?? "0",
      })),
      customer,
    };
  }

  // ── IStoreService ──────────────────────────────────────────────────────────

  /**
   * Busca TODOS os pedidos da loja com paginação automática.
   * @param sinceDate - ISO 8601. Filtra por `updated_at_min` se informado.
   */
  async getAllOrders(sinceDate?: string): Promise<NormalizedOrder[]> {

    const allOrders: NuvemshopOrder[] = [];
    let nextUrl: string | undefined;
    let isFirstPage = true;

    while (isFirstPage || nextUrl) {
      let endpoint: string;

      if (nextUrl) {
        // Usa a URL completa da próxima página retornada no header Link
        endpoint = nextUrl.replace(this.baseUrl, "");
      } else {
        const params = new URLSearchParams({ per_page: "200" });
        // TODO: Confirmar nome do parâmetro de data na Nuvemshop
        if (sinceDate) params.set("updated_at_min", sinceDate);
        endpoint = `/orders?${params.toString()}`;
      }

      const { data, nextPage } = await this.fetchFromNuvemshop<NuvemshopOrder[]>(endpoint);
      allOrders.push(...data);

      nextUrl = nextPage;
      isFirstPage = false;
    }

    return allOrders.map((o) => this.normalize(o));
  }

  /**
   * Busca pedidos filtrados pelos cupons do afiliado.
   *
   * TODO: Confirmar se a API da Nuvemshop suporta filtro por cupom.
   * Se não suportar, esta implementação faz client-side filtering
   * trazendo todos os pedidos e filtrando localmente.
   */
  async getOrdersByDiscountCodes(
    coupons: Coupon[],
    sinceDate?: string
  ): Promise<NormalizedOrder[]> {
    if (coupons.length === 0) return [];

    const couponCodes = new Set(coupons.map((c) => c.code.toUpperCase()));
    const allOrders = await this.getAllOrders(sinceDate);

    // Filtra client-side até confirmarmos se a API suporta filtro por cupom
    return allOrders.filter((o) =>
      o.discountCodes.some((code) => couponCodes.has(code.toUpperCase()))
    );
  }

  async getOrderById(externalOrderId: string): Promise<NormalizedOrder | null> {
    try {
      const { data } = await this.fetchFromNuvemshop<NuvemshopOrder>(
        `/orders/${externalOrderId}`
      );
      return this.normalize(data);
    } catch {
      return null;
    }
  }

  /** Paid, open orders not shipped yet ("Por embalar" = unpacked, "Por enviar" = unfulfilled), only the fields the shipping page needs. */
  async getOpenPaidOrdersByShipping(shippingStatus: "unpacked" | "unfulfilled"): Promise<NuvemshopOrder[]> {
    const params = new URLSearchParams({
      status: "open",
      payment_status: "paid",
      shipping_status: shippingStatus,
      per_page: "200",
      fields: "id,products",
    });
    const orders: NuvemshopOrder[] = [];
    let endpoint: string | undefined = `/orders?${params.toString()}`;
    while (endpoint) {
      try {
        const { data, nextPage }: { data: NuvemshopOrder[]; nextPage: string | undefined } =
          await this.fetchFromNuvemshop<NuvemshopOrder[]>(endpoint);
        orders.push(...data);
        endpoint = nextPage?.replace(this.baseUrl, "");
      } catch (err) {
        // Nuvemshop answers 404 ("Last page is 0") when the filter has no orders.
        if (err instanceof Error && err.message.includes(" 404 ")) break;
        throw err;
      }
    }
    return orders;
  }

  /** Name, link and first image of one product; null when it does not exist (deleted) or the API fails. */
  async getProductInfo(
    externalProductId: string
  ): Promise<{ name: string | null; url: string | null; image_url: string | null } | null> {
    try {
      const { data } = await this.fetchFromNuvemshop<NuvemshopProductInfo>(
        `/products/${externalProductId}?fields=id,name,canonical_url,images`
      );
      return {
        name: data.name?.pt ?? Object.values(data.name ?? {})[0] ?? null,
        url: data.canonical_url,
        image_url: data.images?.[0]?.src ?? null,
      };
    } catch {
      return null;
    }
  }

  /** Size grade (XP → XG that the product actually offers) per product id; lists the catalog instead of one call per product. */
  async getProductGrades(externalProductIds: string[]): Promise<Map<string, string[]>> {
    const wanted = new Set(externalProductIds);
    const grades = new Map<string, string[]>();
    let endpoint: string | undefined = "/products?per_page=200&fields=id,variants";

    while (endpoint && grades.size < wanted.size) {
      const { data, nextPage }: { data: NuvemshopProductVariants[]; nextPage: string | undefined } =
        await this.fetchFromNuvemshop<NuvemshopProductVariants[]>(endpoint);
      for (const product of data) {
        const id = String(product.id);
        if (!wanted.has(id)) continue;
        grades.set(id, gradeOf(product.variants.map((v) => v.values.map((value) => value.pt ?? Object.values(value)[0] ?? ""))));
      }
      endpoint = nextPage?.replace(this.baseUrl, "");
    }

    return grades;
  }

  /** Lists the catalog (few pages) instead of one request per product, to stay under the rate limit. */
  async getProductUrls(externalProductIds: string[]): Promise<Map<string, string>> {
    const wanted = new Set(externalProductIds);
    const urls = new Map<string, string>();
    let endpoint: string | undefined = "/products?per_page=200&fields=id,canonical_url";

    while (endpoint && urls.size < wanted.size) {
      const { data, nextPage }: { data: NuvemshopProductUrl[]; nextPage: string | undefined } =
        await this.fetchFromNuvemshop<NuvemshopProductUrl[]>(endpoint);
      for (const product of data) {
        const id = String(product.id);
        if (wanted.has(id) && product.canonical_url) urls.set(id, product.canonical_url);
      }
      endpoint = nextPage?.replace(this.baseUrl, "");
    }

    return urls;
  }

  private async listAll<T>(firstEndpoint: string): Promise<T[]> {
    const items: T[] = [];
    let endpoint: string | undefined = firstEndpoint;
    while (endpoint) {
      const { data, nextPage }: { data: T[]; nextPage: string | undefined } = await this.fetchFromNuvemshop<T[]>(endpoint);
      items.push(...data);
      endpoint = nextPage?.replace(this.baseUrl, "");
    }
    return items;
  }

  /** Produtos publicados com alguma variante disponível; `variants` traz só as que têm estoque. */
  async getProductsInStock(): Promise<
    { id: number; name: string; price: number; image_url: string | null; url: string; variants: { id: number }[] }[]
  > {
    const products = await this.listAll<NuvemshopShowcaseProduct>(
      "/products?per_page=200&published=true&fields=id,name,canonical_url,images,variants"
    );
    return products.flatMap((p) => {
      const variants = p.variants.filter((v) => v.stock === null || v.stock > 0);
      if (variants.length === 0 || !p.canonical_url) return [];
      return [{
        id: p.id,
        name: p.name.pt ?? Object.values(p.name)[0] ?? "",
        price: Math.min(...variants.map((v) => Number(v.promotional_price ?? v.price ?? 0))),
        image_url: p.images[0]?.src ?? null,
        url: p.canonical_url,
        variants: variants.map((v) => ({ id: v.id })),
      }];
    });
  }

  /** O catálogo inteiro com preço cheio, foto e a pasta de cada produto. */
  async getCatalog(): Promise<StoreProduct[]> {
    const text = (value: Record<string, string>) => value.pt ?? Object.values(value)[0] ?? "";
    const [products, categories] = await Promise.all([
      this.listAll<NuvemshopCatalogProduct>("/products?per_page=200&fields=id,name,published,images,categories,variants"),
      this.listAll<NuvemshopCategory>("/categories?per_page=200&fields=id,name,parent"),
    ]);
    const tree = categories.map((c) => ({ id: c.id, name: text(c.name), parent: c.parent }));
    return products.map((p) => ({
      id: p.id,
      name: text(p.name),
      price: Math.max(0, ...p.variants.map((v) => Number(v.price ?? 0))),
      published: p.published,
      image_url: p.images[0]?.src ?? null,
      category_path: storeCategoryPath(p.categories.map((c) => c.id), tree),
    }));
  }
}

/** Produto da loja que o afiliado pode divulgar (montado da Nuvemshop + vendas; não é tabela). */
export interface ShowcaseProduct {
  id: number;
  name: string;
  /** Menor preço à venda, já com promoção. */
  price: number;
  image_url: string | null;
  url: string;
  /** 1 = mais vendido; null = fora do ranking. */
  best_seller_rank: number | null;
  /** Tamanhos que voltaram ao estoque há pouco e ainda têm peça. */
  restocked_sizes: string[];
}

export interface ShareCoupon {
  code: string;
  discount_percentage: number | null;
}

/** Resposta de GET /api/divulgar. */
export interface ShowcaseData {
  products: ShowcaseProduct[];
  /** null = admin olhando a prévia, ou afiliado sem cupom ativo. */
  coupon: ShareCoupon | null;
}

/** Textos de cashback para os parceiros. Trocar para true no dia em que o cashback for ligado na loja (2027). */
export const CASHBACK_ANNOUNCED: boolean = false;

/** Lançamento do extrato e avaliação, gravados pelo doxi-addons no mesmo banco. */
export interface CashbackEntryRow { order_id: number; kind: string; amount: number }
export interface OrderReviewRow { order_id: number; photos: string[] }

export interface OrderCashback {
  used: number;     // saldo que o cliente gastou neste pedido
  earned: number;   // o que este pedido rendeu pra ele (compra + avaliações)
  reviews: number;  // peças com avaliação publicada
  photos: number;   // dessas, quantas com foto
}

export const NO_CASHBACK: OrderCashback = { used: 0, earned: 0, reviews: 0, photos: 0 };

const cents = (n: number) => Math.round(n * 100) / 100;

/** Resumo por pedido (chave: id do pedido na Nuvemshop). Estorno devolve o uso; "desfeito" tira o que rendeu. */
export function summarizeCashback(entries: CashbackEntryRow[], reviews: OrderReviewRow[]): Map<string, OrderCashback> {
  const byOrder = new Map<string, OrderCashback>();
  const of = (id: number) => {
    const key = String(id);
    const row = byOrder.get(key) ?? { ...NO_CASHBACK };
    byOrder.set(key, row);
    return row;
  };
  for (const e of entries) {
    const row = of(e.order_id);
    if (e.kind === "uso" || e.kind === "estorno") row.used = cents(row.used - e.amount);
    else row.earned = cents(row.earned + e.amount);
  }
  for (const r of reviews) {
    const row = of(r.order_id);
    row.reviews += 1;
    if (r.photos.length > 0) row.photos += 1;
  }
  return byOrder;
}

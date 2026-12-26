"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBoxOpen, faBullhorn, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import { Badge } from "@/src/components/ui/Badge";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { SegmentedControl, type SegmentedOption } from "@/src/components/ui/SegmentedControl";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { useUser } from "@/src/contexts/UserContext";
import { formatCurrency } from "@/src/lib/utils";
import type { ShareCoupon, ShowcaseData, ShowcaseProduct } from "@/src/types";
import { ShareModal } from "./ShareModal";

type ShowcaseFilter = "best" | "restocked" | "all";

const FILTERS: SegmentedOption<ShowcaseFilter>[] = [
  { value: "best", label: "Mais vendidos" },
  { value: "restocked", label: "Voltaram" },
  { value: "all", label: "Todos" },
];

const EMPTY_MESSAGES: Record<ShowcaseFilter, string> = {
  best: "Ainda não há vendas recentes para montar o ranking.",
  restocked: "Nenhum tamanho voltou ao estoque nos últimos 30 dias.",
  all: "Nenhum produto em estoque agora.",
};

/** O admin não tem cupom: vê a página como prévia. */
const PREVIEW_COUPON: ShareCoupon = { code: "SEUCUPOM", discount_percentage: null };

function filterProducts(products: ShowcaseProduct[], filter: ShowcaseFilter): ShowcaseProduct[] {
  if (filter === "restocked") return products.filter((p) => p.restocked_sizes.length > 0);
  if (filter === "all") return products;
  return products
    .filter((p) => p.best_seller_rank !== null)
    .sort((a, b) => (a.best_seller_rank ?? 0) - (b.best_seller_rank ?? 0));
}

export default function DivulgarPage() {
  const { profile } = useUser();
  const isAdmin = profile.role === "admin";
  const [data, setData] = useState<ShowcaseData | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<ShowcaseFilter>("best");
  const [selected, setSelected] = useState<ShowcaseProduct | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/divulgar");
        if (!res.ok) throw new Error(`GET /api/divulgar ${res.status}`);
        setData((await res.json()).data);
      } catch (err) {
        console.error(err);
        setFailed(true);
      }
    }
    load();
  }, []);

  const coupon = data?.coupon ?? (isAdmin ? PREVIEW_COUPON : null);
  const products = data ? filterProducts(data.products, filter) : [];

  const openShare = (product: ShowcaseProduct) => {
    setSelected(product);
    setModalOpen(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="page-title">Divulgar</h2>
        <p className="page-subtitle">Escolha um produto e pegue a foto, a legenda e o link prontos, já com o seu cupom.</p>
      </div>

      {data && !coupon && (
        <div className="callout callout--warning">
          <FontAwesomeIcon icon={faTriangleExclamation} />
          <span>Você ainda não tem um cupom ativo, então suas vendas não seriam contadas. Fale com a gente em Suporte.</span>
        </div>
      )}
      {data && isAdmin && !data.coupon && (
        <div className="callout callout--info">
          <FontAwesomeIcon icon={faBullhorn} />
          <span>Prévia: cada afiliado vê esta página com o cupom dele no lugar de SEUCUPOM.</span>
        </div>
      )}

      <SegmentedControl options={FILTERS} value={filter} onChange={setFilter} />

      {failed ? (
        <Card className="empty-state">
          <FontAwesomeIcon icon={faTriangleExclamation} />
          Não foi possível buscar os produtos da loja. Recarregue a página para tentar de novo.
        </Card>
      ) : !data ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} height="300px" borderRadius="16px" />)}
        </div>
      ) : products.length === 0 ? (
        <Card className="empty-state">
          <FontAwesomeIcon icon={faBoxOpen} />
          {EMPTY_MESSAGES[filter]}
        </Card>
      ) : (
        <div key={filter} className="view-enter grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((product) => (
            <Card key={product.id} className="flex flex-col gap-3 p-3 sm:p-4">
              {product.image_url && (
                <Image src={product.image_url} alt="" width={400} height={400} unoptimized className="aspect-square w-full rounded-xl object-cover" />
              )}
              <div className="flex flex-1 flex-col gap-2">
                {(product.best_seller_rank !== null || product.restocked_sizes.length > 0) && (
                  <div className="flex flex-wrap gap-1.5">
                    {product.best_seller_rank !== null && <Badge tone="brand">{product.best_seller_rank}º mais vendido</Badge>}
                    {product.restocked_sizes.length > 0 && <Badge tone="success">Voltou: {product.restocked_sizes.join(", ")}</Badge>}
                  </div>
                )}
                <p className="line-clamp-3 text-sm font-semibold text-main">{product.name}</p>
                <p className="mt-auto text-sm font-bold text-main">{formatCurrency(product.price)}</p>
              </div>
              <Button type="button" size="sm" onClick={() => openShare(product)} disabled={!coupon}>
                <FontAwesomeIcon icon={faBullhorn} /> Divulgar
              </Button>
            </Card>
          ))}
        </div>
      )}

      {coupon && <ShareModal isOpen={modalOpen} onClose={() => setModalOpen(false)} product={selected} coupon={coupon} />}
    </div>
  );
}

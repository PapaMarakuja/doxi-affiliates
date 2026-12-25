import React, { useEffect, useState } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faDownload, faEyeSlash, faShirt, faStore, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Checkbox } from "@/src/components/ui/Checkbox";
import { SegmentedControl } from "@/src/components/ui/SegmentedControl";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { formatCurrency, getErrorMessage } from "@/src/lib/utils";
import type { StoreProduct } from "@/src/types/pricing";

type ProductFilter = "venda" | "ocultos";

interface ImportProductsProps {
  /** Produtos da loja que já têm roupa na calculadora. */
  registeredIds: Set<number>;
  showHidden: boolean;
  onShowHidden: (show: boolean) => void;
  loadProducts: () => Promise<StoreProduct[]>;
  onImport: (products: StoreProduct[]) => Promise<void>;
  onBack: () => void;
}

/** Escolhe produtos da Nuvemshop pra virarem roupas, cada um na pasta que tem na loja. */
export function ImportProducts({ registeredIds, showHidden, onShowHidden, loadProducts, onImport, onBack }: ImportProductsProps) {
  const [products, setProducts] = useState<StoreProduct[] | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadProducts()
      .then((loaded) => !cancelled && setProducts(loaded))
      .catch((err: unknown) => !cancelled && setError(getErrorMessage(err, "Erro ao buscar os produtos da loja")));
    return () => {
      cancelled = true;
    };
  }, [loadProducts]);

  const fresh = (products ?? []).filter((p) => !registeredIds.has(p.id));
  const listed = fresh.filter((p) => p.published !== showHidden);
  // A escolha vale só pro que está na tela
  const chosen = listed.filter((p) => selected.has(p.id));
  const registered = (products?.length ?? 0) - fresh.length;

  const toggle = (id: number, checked: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });

  const runImport = async () => {
    setImporting(true);
    await onImport(chosen);
    setImporting(false);
  };

  const renderList = () => {
    if (error) {
      return (
        <div className="callout callout--danger" role="alert">
          <FontAwesomeIcon icon={faTriangleExclamation} />
          <p>Não deu pra buscar os produtos: {error}. Recarregue a página pra tentar de novo.</p>
        </div>
      );
    }
    if (!products) return <Skeleton height="320px" />;
    return (
      <>
        <div className="w-full sm:max-w-sm">
          <SegmentedControl<ProductFilter>
            options={[
              { value: "venda", label: `À venda (${fresh.filter((p) => p.published).length})`, icon: faStore },
              { value: "ocultos", label: `Ocultos (${fresh.filter((p) => !p.published).length})`, icon: faEyeSlash },
            ]}
            value={showHidden ? "ocultos" : "venda"}
            onChange={(next) => onShowHidden(next === "ocultos")}
            disabled={importing}
          />
        </div>
        {listed.length === 0 ? (
          <Card className="empty-state">
            <FontAwesomeIcon icon={faShirt} />
            <p>Tudo daqui já está na calculadora.</p>
          </Card>
        ) : (
          <Card key={String(showHidden)} className="view-enter p-4 tabular-nums sm:p-5">
            <Checkbox
              className="min-h-10 items-center border-b border-line pb-3"
              checked={chosen.length === listed.length}
              onChange={(checked) => setSelected(new Set(checked ? listed.map((p) => p.id) : []))}
              disabled={importing}
              label={<span className="font-semibold">Selecionar todos</span>}
            />
            <ul className="divide-y divide-line">
              {listed.map((product) => (
                <li key={product.id}>
                  <Checkbox
                    className="calc-import-row"
                    checked={selected.has(product.id)}
                    onChange={(checked) => toggle(product.id, checked)}
                    disabled={importing}
                    label={
                      <span className="flex items-center gap-3">
                        {product.image_url && (
                          <Image src={product.image_url} alt="" width={48} height={48} unoptimized className="size-12 shrink-0 rounded-lg object-cover" />
                        )}
                        <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                          <span className="min-w-0 flex-1">
                            <span className="block break-words font-semibold">{product.name}</span>
                            <span className="block text-xs text-muted">{product.category_path.join(" › ") || "Sem categoria"}</span>
                          </span>
                          <span className="shrink-0 font-bold">{formatCurrency(product.price)}</span>
                        </span>
                      </span>
                    }
                  />
                </li>
              ))}
            </ul>
          </Card>
        )}
      </>
    );
  };

  return (
    <div className="view-enter flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="transparent" circle size="md" className="shrink-0" aria-label="Voltar para as roupas" onClick={onBack} disabled={importing}>
            <FontAwesomeIcon icon={faArrowLeft} />
          </Button>
          <div className="min-w-0">
            <h2 className="page-title">Importar da Nuvemshop</h2>
            <p className="page-subtitle">
              Traz nome, preço e categoria. Tecido e costura você preenche depois.
              {registered > 0 && ` ${registered} já ${registered === 1 ? "está" : "estão"} na calculadora.`}
            </p>
          </div>
        </div>
        <Button size="sm" className="w-auto" onClick={runImport} loading={importing} disabled={!chosen.length}>
          {!importing && <FontAwesomeIcon icon={faDownload} />}
          {chosen.length ? `Importar ${chosen.length}` : "Importar"}
        </Button>
      </div>
      {renderList()}
    </div>
  );
}

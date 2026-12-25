import React, { useEffect, useRef } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFolder, faFolderOpen, faPen, faSearch, faShirt, faTrash } from "@fortawesome/free-solid-svg-icons";
import { ActionButton, RowActions } from "@/src/components/ui/ActionButton";
import { Badge } from "@/src/components/ui/Badge";
import { Card } from "@/src/components/ui/Card";
import { ExpandRow } from "@/src/components/ui/ExpandRow";
import { analyzePrice, categoryBranch, categoryTrail, formatCurrency, matchesSearch, scrollToElement } from "@/src/lib/utils";
import type { PricingCategory, PricingFabric } from "@/src/types/pricing";
import { formatPct, pricePiece, type PieceDraft } from "./drafts";
import type { PieceView } from "./paths";

interface PieceListProps {
  pieces: PieceDraft[];
  categories: PricingCategory[];
  fabrics: PricingFabric[];
  /** A última pasta aberta, em destaque: é nela que "Nova roupa" cria. */
  selectedId: string | null;
  openIds: Set<string>;
  /** Com texto, troca a árvore pelo que foi encontrado em todas as pastas. */
  search: string;
  view: PieceView;
  isDirty: (piece: PieceDraft) => boolean;
  onOpen: (id: string) => void;
  onToggleFolder: (folder: PricingCategory) => void;
  /** Sai da pesquisa e mostra a pasta aberta na árvore. */
  onRevealFolder: (folder: PricingCategory) => void;
  onEditFolder: (folder: PricingCategory) => void;
  onDeleteFolder: (folder: PricingCategory) => void;
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "pt-BR");
const pieceName = (piece: PieceDraft) => piece.name.trim() || "Roupa sem nome";
const countLabel = (count: number) => (count === 1 ? "1 roupa" : `${count} roupas`);

/** Preço, margem e tecidos de uma roupa, do jeito que a lista mostra. */
function summarize(piece: PieceDraft, fabrics: PricingFabric[]) {
  const { average, priced, price, salePrice } = pricePiece(piece, fabrics);
  // Sem gasto de tecido a margem sairia alta demais
  const margin = price && salePrice > 0 && priced.length ? formatPct(analyzePrice(average, price).marginPct) : null;
  const priceLabel = () => {
    if (!price) return "Falta informar os custos";
    if (salePrice > 0) return margin ? `Preço de venda, margem de ${margin}` : "Preço de venda, falta o gasto de tecido";
    return priced.length > 1 ? `Preço médio de ${priced.length} tecidos` : "Preço sugerido";
  };
  return {
    price: price ? formatCurrency(price) : "—",
    priceLabel: priceLabel(),
    fabricNames: fabrics.filter((f) => piece.links.some((l) => l.fabricId === f.id)).map((f) => f.name),
  };
}

/** As pastas em árvore, que abrem no lugar, com as roupas dentro delas em cards ou em lista. */
export function PieceList({
  pieces,
  categories,
  fabrics,
  selectedId,
  openIds,
  search,
  view,
  isDirty,
  onOpen,
  onToggleFolder,
  onRevealFolder,
  onEditFolder,
  onDeleteFolder,
}: PieceListProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  // Link direto, volta de uma roupa ou da pesquisa: a pasta em destaque pode estar fora da tela
  useEffect(() => {
    scrollToElement(rootRef.current?.querySelector(".expand-row--selected"), { block: "nearest", behavior: "instant" });
  }, []);

  const pathOf = (categoryId: string | null) => categoryTrail(categories, categoryId).map((c) => c.name).join(" › ");

  const renderPieces = (list: PieceDraft[]) => {
    if (!list.length) return null;
    // Na pesquisa importa saber onde a roupa está; dentro da pasta, a coleção
    const placeOf = (piece: PieceDraft) => (search ? pathOf(piece.categoryId) || "Fora das pastas" : piece.collection.trim());

    if (view === "lista") {
      return (
        <ul>
          {list.map((piece) => {
            const { price, priceLabel, fabricNames } = summarize(piece, fabrics);
            return (
              <li key={piece.id}>
                <button type="button" className="calc-row" onClick={() => onOpen(piece.id)}>
                  <FontAwesomeIcon icon={faShirt} className="w-5 shrink-0 text-muted" />
                  {/* No celular o preço desce, e o nome fica com a largura toda */}
                  <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-3 text-sm font-semibold">
                        {pieceName(piece)}
                        {isDirty(piece) && <Badge tone="warning">Não salva</Badge>}
                      </span>
                      <span className="block text-xs text-muted">
                        {[placeOf(piece), fabricNames.join(", ") || "Nenhum tecido marcado"].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-wrap items-baseline gap-x-2 sm:block sm:text-right">
                      <span className="text-sm font-bold sm:block">{price}</span>
                      <span className="text-xs text-muted sm:block">{priceLabel}</span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      );
    }

    return (
      <div className="grid gap-4 py-2 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((piece) => {
          const { price, priceLabel, fabricNames } = summarize(piece, fabrics);
          return (
            <button key={piece.id} type="button" className="calc-piece-card ui-card" onClick={() => onOpen(piece.id)}>
              <span className="flex w-full items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block break-words text-base font-bold text-main">{pieceName(piece)}</span>
                  <span className="block text-xs text-muted">{placeOf(piece) || "Sem coleção"}</span>
                </span>
                {isDirty(piece) && <Badge tone="warning">Não salva</Badge>}
              </span>
              <span>
                <span className="block text-2xl font-extrabold text-main">{price}</span>
                <span className="block text-xs text-muted">{priceLabel}</span>
              </span>
              <span className="mt-auto flex w-full flex-wrap gap-1.5 border-t border-line pt-3">
                {fabricNames.length ? fabricNames.map((name) => <Badge key={name}>{name}</Badge>) : <span className="text-xs text-muted">Nenhum tecido marcado</span>}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  if (search) {
    const folders = categories.filter((c) => matchesSearch(c.name, search)).sort(byName);
    const found = pieces
      .filter((p) => matchesSearch([p.name, p.collection, pathOf(p.categoryId), ...summarize(p, fabrics).fabricNames].join(" "), search))
      .sort(byName);
    if (!folders.length && !found.length) {
      return (
        <Card className="empty-state" role="status">
          <FontAwesomeIcon icon={faSearch} />
          <p>Nada encontrado pra “{search}” em nenhuma pasta.</p>
        </Card>
      );
    }
    return (
      <div className="flex flex-col gap-2 tabular-nums">
        {folders.map((folder) => (
          <button key={folder.id} type="button" className="calc-row" onClick={() => onRevealFolder(folder)}>
            <FontAwesomeIcon icon={faFolder} className="w-5 shrink-0 text-brand" />
            <span className="text-sm font-semibold">{pathOf(folder.id)}</span>
          </button>
        ))}
        {renderPieces(found)}
      </div>
    );
  }

  /** O que está direto em uma pasta (null = fora delas): as subpastas primeiro e depois as roupas. */
  const renderLevel = (parentId: string | null): React.ReactNode => {
    const folders = categories.filter((c) => c.parent_id === parentId).sort(byName);
    const own = pieces.filter((p) => p.categoryId === parentId).sort(byName);
    if (!folders.length && !own.length) return <p className="px-3 py-2 text-sm text-muted">Pasta vazia.</p>;
    return (
      <>
        {folders.map((folder) => {
          const open = openIds.has(folder.id);
          const branch = categoryBranch(categories, folder.id);
          const count = pieces.filter((p) => p.categoryId && branch.has(p.categoryId)).length;
          const empty = count === 0 && branch.size === 1;
          return (
            <ExpandRow
              key={folder.id}
              tree
              open={open}
              selected={folder.id === selectedId}
              onToggle={() => onToggleFolder(folder)}
              header={
                <>
                  <FontAwesomeIcon icon={open ? faFolderOpen : faFolder} className="w-5 shrink-0 text-brand" />
                  <span className="flex min-w-0 flex-col sm:flex-row sm:items-baseline sm:gap-3">
                    <span className="min-w-0 break-words text-sm font-semibold text-main">{folder.name}</span>
                    <span className="shrink-0 text-xs text-muted">{countLabel(count)}</span>
                  </span>
                </>
              }
              actions={
                <RowActions>
                  <ActionButton icon={faPen} label={`Editar ${folder.name}`} onClick={() => onEditFolder(folder)} />
                  <ActionButton
                    icon={faTrash}
                    tone="danger"
                    label={empty ? `Excluir ${folder.name}` : "Só dá pra excluir pasta vazia"}
                    disabled={!empty}
                    onClick={() => onDeleteFolder(folder)}
                  />
                </RowActions>
              }
            >
              {renderLevel(folder.id)}
            </ExpandRow>
          );
        })}
        {renderPieces(own)}
      </>
    );
  };

  if (!categories.length && !pieces.length) {
    return (
      <Card className="empty-state">
        <FontAwesomeIcon icon={faShirt} />
        <p>Nenhuma roupa ainda. Crie uma e marque os tecidos que ela usa pra ver o preço.</p>
      </Card>
    );
  }

  return (
    <div ref={rootRef} className="tabular-nums">
      {renderLevel(null)}
    </div>
  );
}

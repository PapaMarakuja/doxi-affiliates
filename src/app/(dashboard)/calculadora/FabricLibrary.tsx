import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPen, faScroll, faTrash } from "@fortawesome/free-solid-svg-icons";
import { ActionButton, RowActions } from "@/src/components/ui/ActionButton";
import { Card } from "@/src/components/ui/Card";
import { formatCurrency, formatNumber } from "@/src/lib/utils";
import type { PricingFabric } from "@/src/types/pricing";
import { pricePerMeter, toNumber, type PieceDraft } from "./drafts";

interface FabricLibraryProps {
  fabrics: PricingFabric[];
  pieces: PieceDraft[];
  onEdit: (fabric: PricingFabric) => void;
  onDelete: (fabric: PricingFabric) => void;
  onOpenPiece: (id: string) => void;
}

/** Os tecidos comprados e em quais roupas cada um é usado. */
export function FabricLibrary({ fabrics, pieces, onEdit, onDelete, onOpenPiece }: FabricLibraryProps) {
  if (!fabrics.length) {
    return (
      <Card className="empty-state">
        <FontAwesomeIcon icon={faScroll} />
        <p>Nenhum tecido ainda. Cadastre cada tecido uma vez e use em quantas roupas quiser.</p>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 tabular-nums sm:grid-cols-2 xl:grid-cols-3">
      {fabrics.map((fabric) => {
        const uses = pieces.flatMap((piece) => {
          const link = piece.links.find((l) => l.fabricId === fabric.id);
          return link ? [{ piece, meters: toNumber(link.meters) }] : [];
        });
        return (
          <Card key={fabric.id} className="flex flex-col gap-4 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="break-words text-base font-bold text-main">{fabric.name}</h3>
                <p className="text-xs text-muted">
                  {formatNumber(fabric.meters)} m por {formatCurrency(fabric.paid)}
                  {fabric.width > 0 && <> · {formatNumber(fabric.width)} m de largura</>}
                </p>
              </div>
              <RowActions>
                <ActionButton icon={faPen} label={`Editar ${fabric.name}`} onClick={() => onEdit(fabric)} />
                <ActionButton
                  icon={faTrash}
                  tone="danger"
                  label={uses.length ? "Em uso: desmarque nas roupas antes de excluir" : `Excluir ${fabric.name}`}
                  disabled={uses.length > 0}
                  onClick={() => onDelete(fabric)}
                />
              </RowActions>
            </div>

            <p className="text-2xl font-extrabold text-main">
              {formatCurrency(pricePerMeter(fabric))} <span className="text-sm font-semibold text-muted">o metro</span>
            </p>

            <div className="mt-auto border-t border-line pt-3">
              {uses.length === 0 ? (
                <p className="text-xs text-muted">Ainda não é usado em nenhuma roupa.</p>
              ) : (
                <ul className="flex flex-col">
                  {uses.map(({ piece, meters }) => (
                    <li key={piece.id}>
                      <button
                        type="button"
                        className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 text-left text-sm font-semibold text-main hover:text-brand"
                        onClick={() => onOpenPiece(piece.id)}
                      >
                        <span className="min-w-0 truncate">{piece.name.trim() || "Roupa sem nome"}</span>
                        <span className="shrink-0 text-xs font-normal text-muted">
                          {meters > 0 ? `dá ${formatNumber(Math.floor(fabric.meters / meters + 1e-9))} roupas` : "falta o gasto"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {uses.length > 1 && <p className="mt-1 text-xs text-muted">Quantidades contando o tecido todo pra cada roupa.</p>}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

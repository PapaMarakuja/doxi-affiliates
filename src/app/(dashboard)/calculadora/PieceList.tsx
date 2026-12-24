import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faShirt } from "@fortawesome/free-solid-svg-icons";
import { Badge } from "@/src/components/ui/Badge";
import { Card } from "@/src/components/ui/Card";
import { formatCurrency } from "@/src/lib/utils";
import type { PricingFabric } from "@/src/types/pricing";
import { pricePiece, type PieceDraft } from "./drafts";

interface PieceListProps {
  pieces: PieceDraft[];
  fabrics: PricingFabric[];
  isDirty: (piece: PieceDraft) => boolean;
  onOpen: (id: string) => void;
}

/** As roupas da loja, com os tecidos de cada uma e o preço sugerido. */
export function PieceList({ pieces, fabrics, isDirty, onOpen }: PieceListProps) {
  if (!pieces.length) {
    return (
      <Card className="empty-state">
        <FontAwesomeIcon icon={faShirt} />
        <p>Nenhuma roupa ainda. Crie uma e marque os tecidos que ela usa pra ver o preço.</p>
      </Card>
    );
  }

  const sorted = [...pieces].sort(
    (a, b) => (a.collection || "~").localeCompare(b.collection || "~", "pt-BR") || a.name.localeCompare(b.name, "pt-BR"),
  );

  return (
    <div className="grid gap-4 tabular-nums sm:grid-cols-2 xl:grid-cols-3">
      {sorted.map((piece) => {
        const { suggested, priced } = pricePiece(piece, fabrics);
        const names = fabrics.filter((f) => piece.links.some((l) => l.fabricId === f.id)).map((f) => f.name);
        return (
          <button key={piece.id} type="button" className="calc-piece-card ui-card" onClick={() => onOpen(piece.id)}>
            <span className="flex w-full items-start justify-between gap-3">
              <span className="min-w-0">
                <span className="block break-words text-base font-bold text-main">{piece.name.trim() || "Roupa sem nome"}</span>
                <span className="block text-xs text-muted">{piece.collection.trim() || "Sem coleção"}</span>
              </span>
              {isDirty(piece) && <Badge tone="warning">Não salva</Badge>}
            </span>
            <span>
              <span className="block text-2xl font-extrabold text-main">{suggested ? formatCurrency(suggested) : "—"}</span>
              <span className="block text-xs text-muted">
                {!suggested ? "Falta informar os custos" : priced.length > 1 ? `Preço médio de ${priced.length} tecidos` : "Preço sugerido"}
              </span>
            </span>
            <span className="mt-auto flex w-full flex-wrap gap-1.5 border-t border-line pt-3">
              {names.length ? names.map((name) => <Badge key={name}>{name}</Badge>) : <span className="text-xs text-muted">Nenhum tecido marcado</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

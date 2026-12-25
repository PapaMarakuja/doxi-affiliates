"use client";

import React, { useId, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronRight } from "@fortawesome/free-solid-svg-icons";
import { usePresence } from "@/src/hooks/usePresence";
import { cn, scrollToElement } from "@/src/lib/utils";

/** Deve bater com a transição de `.expand-row-collapse` no CSS. */
const COLLAPSE_MS = 250;

interface ExpandRowProps {
  /** Conteúdo do título clicável (a setinha já vem pronta). */
  header: React.ReactNode;
  headerClassName?: string;
  /** Botões ao lado do título, fora da área que abre e fecha. */
  actions?: React.ReactNode;
  /** Com `open`, quem usa controla se está aberta; sem ele, a linha se controla sozinha. */
  open?: boolean;
  onToggle?: () => void;
  /** Visual de árvore de pastas: sem caixa, conteúdo recuado com uma linha guia. */
  tree?: boolean;
  /** Destaca a linha na árvore. */
  selected?: boolean;
  /** Só é montado enquanto a linha está aberta. */
  children: React.ReactNode;
}

/** Linha que abre e fecha. Ao abrir, rola até caber inteira na tela ou, se não couber, até o título ficar no topo. */
export function ExpandRow({ header, headerClassName, actions, open: controlledOpen, onToggle, tree, selected, children }: ExpandRowProps) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlledOpen ?? ownOpen;
  const { mounted } = usePresence(open, COLLAPSE_MS);
  const rowRef = useRef<HTMLDivElement>(null);
  const bodyId = useId();

  const handleTransitionEnd = (event: React.TransitionEvent<HTMLDivElement>) => {
    // transitionend borbulha: ignora as transições do conteúdo
    if (!open || event.target !== event.currentTarget) return;
    // "nearest" já faz a regra: cabe na tela = mostra o fim; não cabe = alinha o topo. A margem é o scroll-margin do CSS.
    scrollToElement(rowRef.current, { block: "nearest" });
  };

  return (
    <div ref={rowRef} className={cn("expand-row", tree && "expand-row--tree", selected && "expand-row--selected")}>
      <div className="expand-row-head">
        <button
          type="button"
          className={cn("expand-row-header", headerClassName)}
          onClick={onToggle ?? (() => setOwnOpen(!open))}
          aria-expanded={open}
          aria-controls={bodyId}
        >
          <FontAwesomeIcon icon={faChevronRight} className="expand-row-chevron w-3 shrink-0 text-xs text-muted" />
          {header}
        </button>
        {actions}
      </div>
      <div id={bodyId} className="expand-row-collapse" data-open={open} inert={!open} onTransitionEnd={handleTransitionEnd}>
        <div>{mounted && <div className="expand-row-body">{children}</div>}</div>
      </div>
    </div>
  );
}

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
  /** Só é montado enquanto a linha está aberta. */
  children: React.ReactNode;
}

/** Linha que abre e fecha. Ao abrir, rola até caber inteira na tela ou, se não couber, até o título ficar no topo. */
export function ExpandRow({ header, headerClassName, children }: ExpandRowProps) {
  const [open, setOpen] = useState(false);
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
    <div ref={rowRef} className="expand-row">
      <button
        type="button"
        className={cn("expand-row-header", headerClassName)}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={bodyId}
      >
        <FontAwesomeIcon icon={faChevronRight} className="expand-row-chevron w-3 shrink-0 text-xs text-muted" />
        {header}
      </button>
      <div id={bodyId} className="expand-row-collapse" data-open={open} inert={!open} onTransitionEnd={handleTransitionEnd}>
        <div>{mounted && <div className="expand-row-body">{children}</div>}</div>
      </div>
    </div>
  );
}

import { useLayoutEffect, useRef } from "react";

/** Um pouco acima da transição de `[data-indicator="slide"]` no CSS (250ms). */
const SLIDE_MS = 300;

/**
 * Faz o fundo da opção ativa deslizar de uma pra outra. Mede a ativa e grava `--ind-x/y/w/h` no container;
 * o desenho é um `::before` no CSS. `data-indicator`: "slide" = anima; "still" = só acompanha o layout.
 */
export function useSlidingIndicator<T extends HTMLElement>(activeKey: string, activeSelector: string) {
  const containerRef = useRef<T>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const active = container.querySelector<HTMLElement>(activeSelector);
    if (!active) {
      container.removeAttribute("data-indicator");
      return;
    }

    // Só desliza se já havia uma seleção visível; na primeira vez aparece no lugar.
    const slideEnd = container.hasAttribute("data-indicator") ? performance.now() + SLIDE_MS : 0;
    const place = () => {
      container.dataset.indicator = performance.now() < slideEnd ? "slide" : "still";
      // offset* ignora transforms (modal abrindo com scale, gaveta do celular)
      container.style.setProperty("--ind-x", `${active.offsetLeft}px`);
      container.style.setProperty("--ind-y", `${active.offsetTop}px`);
      container.style.setProperty("--ind-w", `${active.offsetWidth}px`);
      container.style.setProperty("--ind-h", `${active.offsetHeight}px`);
    };
    place();

    // Barra recolhendo, grupo abrindo, tela girando: acompanha quadro a quadro
    const observer = new ResizeObserver(place);
    observer.observe(container);
    observer.observe(active);
    return () => observer.disconnect();
  }, [activeKey, activeSelector]);

  return containerRef;
}

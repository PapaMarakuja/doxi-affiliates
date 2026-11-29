import { useEffect, useState } from "react";

/** Duração da animação de saída dos dropdowns (deve bater com `.is-closing` no CSS). */
export const PRESENCE_EXIT_MS = 150;

/**
 * Mantém um elemento montado durante a animação de saída.
 * `mounted`: renderizar o elemento. `closing`: aplicar a classe de saída.
 */
export function usePresence(open: boolean, exitMs: number = PRESENCE_EXIT_MS) {
  const [mounted, setMounted] = useState(open);
  const [prevOpen, setPrevOpen] = useState(open);

  // Sincroniza durante o render (mesmo padrão do Modal): abrir monta na hora.
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setMounted(true);
  }

  useEffect(() => {
    if (open || !mounted) return;
    const timer = setTimeout(() => setMounted(false), exitMs);
    return () => clearTimeout(timer);
  }, [open, mounted, exitMs]);

  return { mounted: open || mounted, closing: !open && mounted };
}

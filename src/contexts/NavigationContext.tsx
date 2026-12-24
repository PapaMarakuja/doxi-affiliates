"use client";

import React, { createContext, useContext, useOptimistic, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";

interface NavigationContextValue {
  /** Para onde o usuário está indo: muda no clique, antes de a página carregar. */
  activePath: string;
  isPending: boolean;
  navigate: (href: string) => void;
}

const NavigationContext = createContext<NavigationContextValue | null>(null);

/** Troca de página com resposta imediata. Se a navegação falhar ou redirecionar, `activePath` volta sozinho pra URL real. */
export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [activePath, setActivePath] = useOptimistic(pathname);
  const [isPending, startTransition] = useTransition();

  const navigate = (href: string) => {
    if (href === pathname && !isPending) return;
    startTransition(() => {
      setActivePath(href);
      router.push(href);
    });
  };

  return <NavigationContext.Provider value={{ activePath, isPending, navigate }}>{children}</NavigationContext.Provider>;
}

export function useNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error("useNavigation must be used within a NavigationProvider");
  return ctx;
}

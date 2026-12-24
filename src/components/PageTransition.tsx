"use client";

import React from "react";
import { useNavigation } from "@/src/contexts/NavigationContext";
import { usePresence } from "@/src/hooks/usePresence";
import { Skeleton } from "./ui/Skeleton";

/** No clique a página atual sai; se a próxima demorar, entra o esqueleto. A entrada da nova é do `template.tsx`. */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const { isPending } = useNavigation();
  const { mounted, closing } = usePresence(!isPending);

  return (
    <div aria-busy={isPending}>
      <div hidden={!mounted} className={closing ? "view-leave" : undefined}>
        {children}
      </div>
      {!mounted && (
        <div className="view-enter flex flex-col gap-8">
          <div className="flex flex-col gap-2">
            <Skeleton width="220px" height="30px" />
            <Skeleton width="min(340px, 80%)" height="18px" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton height="112px" borderRadius="16px" />
            <Skeleton height="112px" borderRadius="16px" className="hidden sm:block" />
            <Skeleton height="112px" borderRadius="16px" className="hidden sm:block" />
          </div>
          <Skeleton height="320px" borderRadius="16px" />
        </div>
      )}
    </div>
  );
}

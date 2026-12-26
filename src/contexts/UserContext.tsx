"use client";

import React, { createContext, useContext } from "react";
import type { Affiliate, Profile } from "@/src/types";
import { User } from "@supabase/supabase-js";

interface UserContextValue {
  user: User;
  profile: Profile;
  /** null pra admin. Atualiza quando o perfil é salvo. */
  affiliate: Affiliate | null;
  /** Abre "Meu Perfil"; `true` já entra editando. */
  openProfile: (startInEditMode?: boolean) => void;
}

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({ children, ...value }: UserContextValue & { children: React.ReactNode }) {
  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error("useUser must be used within a UserProvider");
  }
  return context;
}

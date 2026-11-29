import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { cn } from "@/src/lib/utils";

export type ActionTone = "neutral" | "info" | "success" | "warning" | "danger";

interface ActionButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: IconDefinition;
  /** Texto do tooltip e do leitor de tela. */
  label: string;
  tone?: ActionTone;
  loading?: boolean;
}

/** Botão de ícone das ações de linha (tabelas, listas). Neutro em repouso, ganha a cor do tom no hover. */
export function ActionButton({ icon, label, tone = "neutral", loading = false, disabled, className, ...props }: ActionButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={cn("action-button", `action-button--${tone}`, className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <span className="ui-button-spinner action-button-spinner" /> : <FontAwesomeIcon icon={icon} />}
    </button>
  );
}

/** Agrupa os ActionButtons de uma linha, alinhados à direita. */
export function RowActions({ children }: { children: React.ReactNode }) {
  return <div className="row-actions">{children}</div>;
}

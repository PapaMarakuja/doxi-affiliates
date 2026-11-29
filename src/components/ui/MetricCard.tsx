import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { Card } from "@/src/components/ui/Card";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { cn } from "@/src/lib/utils";

export type MetricTone = "pink" | "green" | "blue" | "amber" | "red" | "purple" | "navy";

/**
 * - default: KPI padrão das páginas.
 * - highlight: o número principal da tela (fundo da marca). Use no máximo um por grupo.
 * - compact: números secundários (totais gerais, resumos em grade densa).
 */
export type MetricVariant = "default" | "highlight" | "compact";

interface MetricCardProps {
  icon: IconDefinition;
  label: string;
  value: React.ReactNode;
  tone?: MetricTone;
  variant?: MetricVariant;
  hint?: React.ReactNode;
  loading?: boolean;
  valueClassName?: string;
}

/** Dachshund estilizado (corpo-salsicha) usado como marca d'água dos cards. */
function DachshundShape({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 100" aria-hidden="true" focusable="false">
      <path d="M44 48 C 34 40, 26 30, 20 22" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
      <rect x="38" y="34" width="118" height="34" rx="17" />
      <rect x="50" y="58" width="10" height="26" rx="5" />
      <rect x="68" y="58" width="10" height="26" rx="5" />
      <rect x="124" y="58" width="10" height="26" rx="5" />
      <rect x="142" y="58" width="10" height="26" rx="5" />
      <circle cx="160" cy="32" r="17" />
      <rect x="164" y="30" width="30" height="15" rx="7.5" />
      <ellipse cx="152" cy="42" rx="7" ry="14" transform="rotate(-18 152 42)" />
    </svg>
  );
}

export function MetricCard({
  icon,
  label,
  value,
  tone = "pink",
  variant = "default",
  hint,
  loading = false,
  valueClassName,
}: MetricCardProps) {
  return (
    <Card className={cn("stat-card", `stat-card--${variant}`, `stat-card--${tone}`)}>
      <div className="stat-card-body">
        <span className="stat-card-label">{label}</span>
        {/* No destaque o fundo é da marca: cor de texto fixa para manter contraste */}
        <div className={cn("stat-card-value", variant !== "highlight" && valueClassName)}>
          {loading ? <Skeleton width="110px" height={variant === "compact" ? "22px" : "30px"} /> : value}
        </div>
        {hint && !loading && <div className="stat-card-hint">{hint}</div>}
      </div>
      <FontAwesomeIcon icon={icon} className="stat-card-icon" aria-hidden="true" />
      <DachshundShape className="stat-card-shape" />
    </Card>
  );
}

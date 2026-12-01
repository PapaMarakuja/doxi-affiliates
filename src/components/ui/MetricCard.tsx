import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { Card } from "@/src/components/ui/Card";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { cn } from "@/src/lib/utils";
import { DachshundShape } from "@/src/components/ui/DachshundShape";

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

"use client";

import { SizeChart, type SizeChartSeries } from "@/src/components/dashboard/SizeChart";
import { sizeOf, toSizePoints } from "@/src/lib/utils";
import type { RestockVariantSummary } from "@/src/types/restockSubscription";

const SERIES: SizeChartSeries[] = [
  { key: "pending", label: "Aguardando", color: "var(--warning)" },
  { key: "notified", label: "Avisadas", color: "var(--success)" },
];

/** Inscrições por tamanho de um produto, empilhando aguardando e notificados. Com cor e tamanho ("PP / Orange"), uma barra por combinação. */
export function RestockSizeChart({ variants, grade }: { variants: RestockVariantSummary[]; grade: string[] }) {
  const combos = variants.some((v) => v.variant_label.includes("/"));
  const points = toSizePoints(
    variants.map((v) => ({
      size: combos ? v.variant_label : sizeOf(v.variant_label),
      counts: { pending: v.pending, notified: v.notified },
    })),
    SERIES.map((s) => s.key),
    grade
  );
  return <SizeChart points={points} series={SERIES} />;
}

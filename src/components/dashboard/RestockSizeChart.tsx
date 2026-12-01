"use client";

import { SizeChart, type SizeChartSeries } from "@/src/components/dashboard/SizeChart";
import { sizeOf, toSizePoints } from "@/src/lib/utils";
import type { RestockVariantSummary } from "@/src/types/restockSubscription";

const SERIES: SizeChartSeries[] = [
  { key: "pending", label: "Aguardando", color: "var(--warning)" },
  { key: "notified", label: "Notificados", color: "var(--success)" },
];

/** Inscrições por tamanho de um produto, empilhando aguardando e notificados. */
export function RestockSizeChart({ variants, grade }: { variants: RestockVariantSummary[]; grade: string[] }) {
  const points = toSizePoints(
    variants.map((v) => ({ size: sizeOf(v.variant_label), counts: { pending: v.pending, notified: v.notified } })),
    SERIES.map((s) => s.key),
    grade
  );
  return <SizeChart points={points} series={SERIES} />;
}

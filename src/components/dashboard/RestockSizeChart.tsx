"use client";

import React from "react";
import { Bar, BarChart, CartesianGrid, Rectangle, ResponsiveContainer, Tooltip, XAxis, YAxis, type BarShapeProps } from "recharts";
import { formatNumber } from "@/src/lib/utils";
import type { RestockVariantSummary } from "@/src/types/restockSubscription";

const PENDING_COLOR = "var(--warning)";
const NOTIFIED_COLOR = "var(--success)";
const TOP_RADIUS: [number, number, number, number] = [8, 8, 0, 0];
const FIXED_SIZES = ["XP", "PP", "P", "M", "G", "GG", "XG"];

interface SizePoint {
  size: string;
  pending: number;
  notified: number;
}

/** Sempre XP → XG (zerados quando ninguém pediu); outros tamanhos entram no fim. "Rosa / M" conta como M. */
export function toSizePoints(variants: RestockVariantSummary[]): SizePoint[] {
  const points = new Map<string, SizePoint>(FIXED_SIZES.map((size) => [size, { size, pending: 0, notified: 0 }]));
  for (const v of variants) {
    const size = (v.variant_label.split("/").pop() ?? v.variant_label).trim().toUpperCase();
    const point = points.get(size) ?? { size, pending: 0, notified: 0 };
    point.pending += v.pending;
    point.notified += v.notified;
    points.set(size, point);
  }
  return [...points.values()];
}

const axisTick = { fill: "var(--text-muted)", fontSize: 12 };

interface SizeTooltipProps {
  active?: boolean;
  payload?: { payload: SizePoint }[];
}

function SizeTooltip({ active, payload }: SizeTooltipProps) {
  if (!active || !payload?.length) return null;
  const v = payload[0].payload;
  return (
    <div className="dash-chart-tooltip-wrapper" style={{ "--chart-color": PENDING_COLOR } as React.CSSProperties}>
      <div className="dash-chart-tooltip-header">
        <span className="dash-chart-tooltip-label">Tamanho {v.size}</span>
      </div>
      <div className="dash-chart-tooltip-body">
        <span className="text-sm font-bold text-warning">{formatNumber(v.pending)} aguardando</span>
        <span className="text-sm font-bold text-success">{formatNumber(v.notified)} notificados</span>
      </div>
    </div>
  );
}

/** Inscrições por tamanho de um produto, empilhando aguardando e notificados. */
export function RestockSizeChart({ variants }: { variants: RestockVariantSummary[] }) {
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-3 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-warning" /> Aguardando
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-success" /> Notificados
        </span>
      </div>
      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={toSizePoints(variants)} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
            <XAxis dataKey="size" tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={axisTick} axisLine={false} tickLine={false} />
            <Tooltip cursor={{ fill: "var(--hover)" }} content={<SizeTooltip />} />
            <Bar
              dataKey="pending"
              stackId="size"
              fill={PENDING_COLOR}
              maxBarSize={42}
              // Arredonda o topo só quando não há notificados empilhados por cima
              shape={(props: BarShapeProps) => (
                <Rectangle {...props} radius={(props.payload as SizePoint).notified > 0 ? 0 : TOP_RADIUS} />
              )}
            />
            <Bar dataKey="notified" stackId="size" fill={NOTIFIED_COLOR} radius={TOP_RADIUS} maxBarSize={42} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

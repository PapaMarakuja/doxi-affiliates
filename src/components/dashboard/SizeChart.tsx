"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import { FIXED_SIZES, formatNumber, type SizePoint } from "@/src/lib/utils";

const axisTick = { fill: "var(--text-muted)", fontSize: 12 };
const BAR_MAX = 24;
const BAR_GAP = 4;

/** Bar thickness that fits the size band (thinner on narrow screens, at most BAR_MAX). */
export function barSizeFor(bandWidth: number, seriesCount: number): number {
  return Math.round(Math.max(6, Math.min(BAR_MAX, (bandWidth * 0.7 - (seriesCount - 1) * BAR_GAP) / seriesCount)));
}

/** Horizontal shift that re-centers the non-zero bars of a size (a lone bar sits in the middle instead of its slot). */
export function centerShift(values: number[], index: number, barSize: number): number {
  const visible = values.map((v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0);
  const position = visible.indexOf(index);
  if (position < 0) return 0;
  const slot = barSize + BAR_GAP;
  return ((values.length - visible.length) * slot) / 2 + (position - index) * slot;
}

interface WrappedTickProps {
  x?: number;
  y?: number;
  payload?: { value: string };
  bandWidth: number;
}

/** X-axis label that wraps into up to two lines and truncates to fit its band (long variant names on mobile). */
function WrappedTick({ x = 0, y = 0, payload, bandWidth }: WrappedTickProps) {
  const maxChars = Math.max(3, Math.floor(bandWidth / 6.5));
  const lines: string[] = [];
  for (const word of (payload?.value ?? "").split(" ")) {
    const last = lines[lines.length - 1];
    if (last !== undefined && (last + " " + word).length <= maxChars)
      lines[lines.length - 1] = last + " " + word;
    else lines.push(word);
  }
  const shown = lines
    .slice(0, 2)
    .map((l) => (l.length > maxChars ? l.slice(0, maxChars - 1) + "…" : l));
  if (lines.length > 2)
    shown[1] = shown[1].slice(0, Math.max(1, maxChars - 1)) + "…";
  return (
    <text
      x={x}
      y={y + 12}
      textAnchor="middle"
      fill="var(--text-muted)"
      fontSize={11}
    >
      <title>{payload?.value}</title>
      {shown.map((line, i) => (
        <tspan key={i} x={x} dy={i === 0 ? 0 : 13}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

export interface SizeChartSeries {
  key: string;
  label: string;
  /** CSS color, e.g. "var(--warning)". */
  color: string;
}

interface SizeTooltipProps {
  active?: boolean;
  payload?: { payload: SizePoint }[];
  series: SizeChartSeries[];
}

function SizeTooltip({ active, payload, series }: SizeTooltipProps) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="dash-chart-tooltip-wrapper">
      <div className="dash-chart-tooltip-header">
        <span className="dash-chart-tooltip-label">
          {FIXED_SIZES.includes(point.size)
            ? `Tamanho ${point.size}`
            : point.size}
        </span>
      </div>
      <div className="dash-chart-tooltip-body">
        {series.map((s) => (
          <span
            key={s.key}
            className="text-sm font-bold"
            style={{ color: s.color }}
          >
            {formatNumber(Number(point[s.key]))} {s.label.toLowerCase()}
          </span>
        ))}
      </div>
    </div>
  );
}

/** One bar per series side by side in each size. */
export function SizeChart({
  points,
  series,
}: {
  points: SizePoint[];
  series: SizeChartSeries[];
}) {
  const [chartWidth, setChartWidth] = React.useState(0);
  const hasLongLabels = points.some((p) => p.size.length > 4);
  const bandWidth =
    chartWidth > 0 ? (chartWidth - 40) / Math.max(1, points.length) : 60;
  const barSize = barSizeFor(bandWidth, series.length);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-3 text-xs text-muted">
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-full"
              style={{ background: s.color }}
            />{" "}
            {s.label}
          </span>
        ))}
      </div>
      {/* Nomes compridos (cores) precisam de espaço: no celular o gráfico rola de lado em vez de espremer */}
      <div className="overflow-x-auto">
        <div
          className="h-52 w-full"
          style={{ minWidth: points.length * (hasLongLabels ? 76 : 36) }}
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
            onResize={(width) => setChartWidth(width)}
          >
            <BarChart
              data={points}
              margin={{ top: 4, right: 4, left: -24, bottom: 0 }}
              barGap={BAR_GAP}
              barSize={barSize}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--border)"
              />
              <XAxis
                dataKey="size"
                tick={<WrappedTick bandWidth={bandWidth} />}
                interval={0}
                height={36}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={axisTick}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "var(--hover)" }}
                content={<SizeTooltip series={series} />}
              />
              {series.map((s, index) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  fill={s.color}
                  isAnimationActive={false}
                  radius={[Math.min(6, barSize / 2), Math.min(6, barSize / 2), 0, 0]}
                  shape={(props: BarShapeProps) => {
                    const point = props.payload as SizePoint;
                    const values = series.map((item) => Number(point[item.key]));
                    return <Rectangle {...props} x={Number(props.x) + centerShift(values, index, barSize)} />;
                  }}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

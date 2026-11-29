'use client';

import { useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { formatCurrency, formatNumber } from '@/src/lib/utils';
import type { MonthlyChartPoint } from '@/src/types';

const COMMISSION_COLOR = 'var(--pink-dark)';
const SALES_COLOR = 'var(--info)';

interface ChartTooltipProps {
  active?: boolean;
  payload?: { value: number; payload: MonthlyChartPoint }[];
  color: string;
  caption: string;
  format: (value: number) => string;
}

function ChartTooltip({ active, payload, color, caption, format }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const point = payload[0];
  return (
    <div className='dash-chart-tooltip-wrapper' style={{ '--chart-color': color } as React.CSSProperties}>
      <div className='dash-chart-tooltip-header'>
        <span className='dash-chart-tooltip-dot' />
        <span className='dash-chart-tooltip-label'>{point.payload.period}</span>
      </div>
      <div className='dash-chart-tooltip-body'>
        <span className='dash-chart-tooltip-value'>{format(point.value)}</span>
        <span className='dash-chart-tooltip-sub'>{caption}</span>
      </div>
    </div>
  );
}

interface ChartCardProps {
  title: string;
  total: string;
  month: string;
  color: string;
  loading: boolean;
  children: React.ReactElement;
}

function ChartCard({ title, total, month, color, loading, children }: ChartCardProps) {
  return (
    <section className='dash-main-card' style={{ '--chart-color': color } as React.CSSProperties}>
      <div className='dash-chart-header'>
        <div>
          <h3 className='dash-chart-title'>{title}</h3>
          <p className='dash-chart-subtitle'>Últimos 12 meses</p>
        </div>
        <div className='dash-chart-totals'>
          <div className='dash-chart-total'>
            <span className='dash-chart-total-value'>{loading ? <Skeleton width='80px' height='24px' /> : total}</span>
            <span className='dash-chart-total-caption'>no período</span>
          </div>
          <div className='dash-chart-total dash-chart-total--month'>
            <span className='dash-chart-total-value'>{loading ? <Skeleton width='60px' height='24px' /> : month}</span>
            <span className='dash-chart-total-caption'>este mês</span>
          </div>
        </div>
      </div>
      <div className='dash-chart-container'>
        {loading ? (
          <Skeleton width='100%' height='100%' borderRadius='16px' />
        ) : (
          <ResponsiveContainer width='100%' height='100%'>
            {children}
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}

const axisTick = { fill: 'var(--text-muted)', fontSize: 12 };

export function DashboardCharts({ data, loading }: { data: MonthlyChartPoint[]; loading: boolean }) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const totalCommission = data.reduce((sum, p) => sum + p.commission, 0);
  const totalSales = data.reduce((sum, p) => sum + p.sales, 0);
  const current = data.at(-1); // último ponto = mês atual

  return (
    <div className='grid grid-cols-1 gap-6 xl:grid-cols-2'>
      <ChartCard
        title='Comissões por mês'
        total={formatCurrency(totalCommission)}
        month={formatCurrency(current?.commission ?? 0)}
        color={COMMISSION_COLOR}
        loading={loading}
      >
        <BarChart
          data={data}
          margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
          onMouseMove={(state) => setHoverIndex(typeof state.activeTooltipIndex === 'number' ? state.activeTooltipIndex : null)}
          onMouseLeave={() => setHoverIndex(null)}
        >
          <CartesianGrid strokeDasharray='3 3' vertical={false} stroke='var(--border)' />
          <XAxis dataKey='label' axisLine={false} tickLine={false} tick={axisTick} dy={8} interval='preserveStartEnd' />
          <YAxis axisLine={false} tickLine={false} tick={axisTick} width={64} tickFormatter={(v: number) => `R$ ${formatNumber(v)}`} />
          <Tooltip
            cursor={{ fill: 'var(--hover)' }}
            content={<ChartTooltip color={COMMISSION_COLOR} caption='Comissão no mês' format={formatCurrency} />}
          />
          <Bar dataKey='commission' fill={COMMISSION_COLOR} radius={[8, 8, 0, 0]} maxBarSize={42}>
            {data.map((point, index) => (
              <Cell key={point.label} fillOpacity={hoverIndex === null || hoverIndex === index ? 1 : 0.45} />
            ))}
          </Bar>
        </BarChart>
      </ChartCard>

      <ChartCard
        title='Vendas por mês'
        total={formatNumber(totalSales)}
        month={formatNumber(current?.sales ?? 0)}
        color={SALES_COLOR}
        loading={loading}
      >
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id='salesFill' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0%' stopColor={SALES_COLOR} stopOpacity={0.28} />
              <stop offset='100%' stopColor={SALES_COLOR} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray='3 3' vertical={false} stroke='var(--border)' />
          <XAxis dataKey='label' axisLine={false} tickLine={false} tick={axisTick} dy={8} interval='preserveStartEnd' />
          <YAxis axisLine={false} tickLine={false} tick={axisTick} width={40} allowDecimals={false} />
          <Tooltip
            cursor={{ stroke: SALES_COLOR, strokeOpacity: 0.12, strokeWidth: 28 }}
            content={<ChartTooltip color={SALES_COLOR} caption='Vendas pagas no mês' format={formatNumber} />}
          />
          <Area
            type='monotone'
            dataKey='sales'
            stroke={SALES_COLOR}
            strokeWidth={3}
            fill='url(#salesFill)'
            dot={{ r: 4, fill: 'var(--card-bg)', stroke: SALES_COLOR, strokeWidth: 2 }}
            activeDot={{ r: 6, fill: SALES_COLOR, stroke: 'var(--card-bg)', strokeWidth: 3 }}
          />
        </AreaChart>
      </ChartCard>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUserCheck, faReceipt, faPercent, faHandHoldingDollar, faRankingStar, faBed } from '@fortawesome/free-solid-svg-icons';
import { MetricCard } from '@/src/components/ui/MetricCard';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { cn, formatCurrency, formatDate, formatNumber } from '@/src/lib/utils';

const formatShortDate = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date(iso));
import type { AdminOverviewData } from '@/src/app/api/admin/overview/route';

type RankBy = 'commission' | 'sales';

const RANK_OPTIONS: { value: RankBy; label: string }[] = [
  { value: 'commission', label: 'Comissão' },
  { value: 'sales', label: 'Vendas' },
];

export function AdminOverview() {
  const { navigate } = useNavigation();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rankBy, setRankBy] = useState<RankBy>('commission');

  useEffect(() => {
    fetch('/api/admin/overview')
      .then(async (res) => {
        const json = (await res.json()) as { data?: AdminOverviewData; error?: string };
        if (!res.ok || !json.data) throw new Error(json.error ?? 'Erro ao carregar a operação.');
        setData(json.data);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Erro ao carregar a operação.'));
  }, []);

  const loading = !data && !error;
  const metricOf = (a: AdminOverviewData['topAffiliates'][number]) => (rankBy === 'commission' ? a.commission : a.sales);
  const ranking = [...(data?.topAffiliates ?? [])].sort((a, b) => metricOf(b) - metricOf(a)).slice(0, 5);
  const topMax = Math.max(...ranking.map(metricOf), 1);
  const owed = (data?.payable.available ?? 0) + (data?.payable.pendingWithdrawals ?? 0);

  return (
    <section className='flex flex-col gap-5'>
      <div>
        <h2 className='section-title'>Operação do programa</h2>
        <p className='section-desc'>Mês atual, só vendas com cupom de afiliado. Visível só para administradores.</p>
      </div>

      {error && <div className='callout callout--danger'><p className='m-0'>{error}</p></div>}

      <div className='metric-grid'>
        <MetricCard
          icon={faUserCheck}
          tone='purple'
          label='Afiliados ativos no mês'
          loading={loading}
          value={data ? `${data.month.activeAffiliates} de ${data.month.totalAffiliates}` : '—'}
          hint='Com pelo menos 1 venda paga'
        />
        <MetricCard
          icon={faReceipt}
          tone='blue'
          label='Ticket médio dos afiliados'
          loading={loading}
          value={formatCurrency(data?.month.avgTicket ?? 0)}
          hint={data ? `${formatNumber(data.month.sales)} venda(s) de afiliados · ${formatCurrency(data.month.revenue)}` : undefined}
        />
        <MetricCard
          icon={faPercent}
          tone='amber'
          label='Custo do programa'
          loading={loading}
          value={`${(data?.month.programCostPct ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}
          hint={data ? `${formatCurrency(data.month.commission)} em comissões sobre a receita` : undefined}
        />
        <MetricCard
          icon={faHandHoldingDollar}
          tone='green'
          variant='highlight'
          label='A pagar aos afiliados'
          loading={loading}
          value={formatCurrency(owed)}
          hint={data ? `${data.payable.pendingCount} saque(s) pendente(s) · ${formatCurrency(data.payable.available)} disponível` : undefined}
        />
      </div>

      <div className='grid grid-cols-1 gap-6 xl:grid-cols-2'>
        <section className='dash-main-card dash-main-card--compact'>
          <div className='dash-chart-header'>
            <div>
              <h3 className='dash-chart-title'>
                <FontAwesomeIcon icon={faRankingStar} className='text-base text-muted' /> Top afiliados do mês
              </h3>
              <p className='dash-chart-subtitle'>{rankBy === 'commission' ? 'Por comissão gerada' : 'Por quantidade de vendas'}</p>
            </div>
            <div className='pill-toggle' role='radiogroup' aria-label='Ordenar ranking por'>
              {RANK_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type='button'
                  role='radio'
                  aria-checked={rankBy === opt.value}
                  className={cn('pill-toggle-option', rankBy === opt.value && 'pill-toggle-option--active')}
                  onClick={() => setRankBy(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          {loading ? (
            <Skeleton height='160px' borderRadius='12px' />
          ) : ranking.length > 0 ? (
            <ol className='rank-list'>
              {ranking.map((a, index) => (
                <li key={a.id} className='rank-item'>
                  <span className='rank-position'>{index + 1}</span>
                  <div className='min-w-0 flex-1'>
                    <div className='flex items-baseline justify-between gap-3'>
                      <Link href={`/afiliados/${a.id}`} onNavigate={(e) => { e.preventDefault(); navigate(`/afiliados/${a.id}`); }} className='truncate font-semibold text-main hover:text-brand'>{a.name}</Link>
                      <span className='shrink-0 font-bold text-main'>
                        {rankBy === 'commission' ? formatCurrency(a.commission) : `${formatNumber(a.sales)} venda${a.sales === 1 ? '' : 's'}`}
                      </span>
                    </div>
                    <div className='rank-bar'>
                      <span style={{ width: `${(metricOf(a) / topMax) * 100}%` }} />
                    </div>
                    <span className='text-xs text-muted'>
                      {rankBy === 'commission'
                        ? `${formatNumber(a.sales)} venda${a.sales === 1 ? '' : 's'} · ${formatCurrency(a.revenue)} em receita`
                        : `${formatCurrency(a.commission)} de comissão · ${formatCurrency(a.revenue)} em receita`}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className='section-desc'>Nenhuma venda com cupom neste mês ainda.</p>
          )}
        </section>

        <section className='dash-main-card dash-main-card--compact' style={{ '--chart-color': 'var(--warning)' } as React.CSSProperties}>
          <div className='dash-chart-header'>
            <div>
              <h3 className='dash-chart-title'>
                <FontAwesomeIcon icon={faBed} className='text-base text-muted' /> Afiliados parados
              </h3>
              <p className='dash-chart-subtitle'>Sem venda há mais de 30 dias. Vale um contato.</p>
            </div>
            {data && <span className='dash-chart-total-value'>{data.inactiveAffiliates.length}</span>}
          </div>
          {loading ? (
            <Skeleton height='160px' borderRadius='12px' />
          ) : data && data.inactiveAffiliates.length > 0 ? (
            <ul className='ops-list'>
              {data.inactiveAffiliates.map((a) => (
                <li key={a.id} className='ops-row'>
                  <Link href={`/afiliados/${a.id}`} onNavigate={(e) => { e.preventDefault(); navigate(`/afiliados/${a.id}`); }} className='truncate font-semibold text-main hover:text-brand'>{a.name}</Link>
                  <span className='shrink-0 text-muted'>
                    {a.lastSaleAt ? (
                      <>
                        <span className='hidden sm:inline'>última venda em {formatDate(a.lastSaleAt)}</span>
                        <span className='sm:hidden' title={`Última venda em ${formatDate(a.lastSaleAt)}`}>{formatShortDate(a.lastSaleAt)}</span>
                      </>
                    ) : (
                      'nunca vendeu'
                    )}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className='section-desc'>Todos os afiliados venderam nos últimos 30 dias.</p>
          )}
        </section>
      </div>
    </section>
  );
}

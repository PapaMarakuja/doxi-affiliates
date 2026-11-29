'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faTicket,
  faSearch,
  faUser,
  faPlus,
  faArrowsRotate,
  faBagShopping,
  faCoins,
  faCalendarDay,
  faChartBar,
  faPercent,
  faCalendarCheck,
  faArrowDownWideShort,
  faHandHoldingDollar,
} from '@fortawesome/free-solid-svg-icons';
import { CouponCreateModal } from '@/src/components/ui/CouponCreateModal';
import { Select } from '@/src/components/ui/Select';
import { Input } from '@/src/components/ui/Input';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { MetricCard } from '@/src/components/ui/MetricCard';
import { CouponCard } from './CouponCard';
import { useToast } from '@/src/contexts/ToastContext';
import { useConfirmDialog } from '@/src/contexts/ConfirmDialogContext';
import type { Coupon } from '@/src/types';
import type { CouponStats, CouponsPageData } from '@/src/app/api/coupons/stats/route';
import { formatCommissionSplit, formatCurrency, formatNumber } from '@/src/lib/utils';

// ── Types ──────────────────────────────────────────────────────────────────────

// ── Sort Options ───────────────────────────────────────────────────────────────

type SortKey =
  | 'most_used'
  | 'most_revenue'
  | 'most_discount'
  | 'most_commission'
  | 'newest'
  | 'alphabetical';

type SortDirection = 'asc' | 'desc';

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'most_used', label: 'Mais usados no mês' },
  { key: 'most_revenue', label: 'Maior receita no mês' },
  { key: 'most_discount', label: 'Mais descontos no mês' },
  { key: 'most_commission', label: 'Mais comissão no mês' },
  { key: 'newest', label: 'Mais recente' },
  { key: 'alphabetical', label: 'A → Z' },
];

const SORT_STORAGE_KEY = 'doxi_coupons_sort';
const SORT_DIR_STORAGE_KEY = 'doxi_coupons_sort_dir';

function getStoredSort(): SortKey {
  if (typeof window === 'undefined') return 'most_used';
  const stored = localStorage.getItem(SORT_STORAGE_KEY);
  if (stored && SORT_OPTIONS.some((o) => o.key === stored)) return stored as SortKey;
  return 'most_used';
}

function getStoredDir(): SortDirection {
  if (typeof window === 'undefined') return 'desc';
  const stored = localStorage.getItem(SORT_DIR_STORAGE_KEY);
  return stored === 'asc' ? 'asc' : 'desc';
}

function sortCoupons(
  coupons: CouponStats[],
  sortKey: SortKey,
  sortDir: SortDirection
): CouponStats[] {
  const sorted = [...coupons];
  const isAsc = sortDir === 'asc';

  switch (sortKey) {
    case 'most_used':
      return sorted.sort((a, b) =>
        isAsc ? a.monthlyUses - b.monthlyUses : b.monthlyUses - a.monthlyUses
      );
    case 'most_revenue':
      return sorted.sort((a, b) =>
        isAsc ? a.monthlyRevenue - b.monthlyRevenue : b.monthlyRevenue - a.monthlyRevenue
      );
    case 'most_discount':
      return sorted.sort((a, b) =>
        isAsc ? a.monthlyDiscount - b.monthlyDiscount : b.monthlyDiscount - a.monthlyDiscount
      );
    case 'most_commission':
      return sorted.sort((a, b) =>
        isAsc
          ? a.monthlyCommission - b.monthlyCommission
          : b.monthlyCommission - a.monthlyCommission
      );
    case 'newest':
      return sorted.sort((a, b) => {
        const timeA = new Date(a.coupon.created_at).getTime();
        const timeB = new Date(b.coupon.created_at).getTime();
        return isAsc ? timeA - timeB : timeB - timeA;
      });
    case 'alphabetical':
      return sorted.sort((a, b) => {
        const comp = a.coupon.code.localeCompare(b.coupon.code, 'pt-BR');
        return isAsc ? comp : -comp;
      });
    default:
      return sorted;
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────────


const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const currentDate = new Date();
const CURRENT_MONTH = currentDate.getMonth() + 1;
const CURRENT_YEAR = currentDate.getFullYear();

const yearOptions = Array.from({ length: 5 }, (_, i) => ({
  value: CURRENT_YEAR - i,
  label: (CURRENT_YEAR - i).toString(),
}));

const monthOptions = MONTHS.map((m, i) => ({
  value: i + 1,
  label: m,
}));

const NO_AFFILIATE = '__none__';

const sortDirOptions = [
  { value: 'desc', label: 'Decrescente' },
  { value: 'asc', label: 'Crescente' },
];

// ── Component ──────────────────────────────────────────────────────────────────

export default function CuponsPage() {
  const { addToast } = useToast();
  const confirm = useConfirmDialog();
  const [data, setData] = useState<CouponsPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterLoading, setFilterLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingCouponId, setDeletingCouponId] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [codeFilter, setCodeFilter] = useState('');
  const [affiliateFilter, setAffiliateFilter] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>(getStoredSort);
  const [sortDir, setSortDir] = useState<SortDirection>(getStoredDir);

  const [filterMonth, setFilterMonth] = useState<number>(CURRENT_MONTH);
  const [filterYear, setFilterYear] = useState<number>(CURRENT_YEAR);

  // Busca dados da nossa base (orders)
  const loadData = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/coupons/stats?month=${filterMonth}&year=${filterYear}`
      );
      if (res.ok) {
        const json = await res.json();
        if (json.data) setData(json.data);
      }
    } catch {
      // silencioso
    } finally {
      setLoading(false);
      setFilterLoading(false);
      setRefreshing(false);
    }
  }, [filterMonth, filterYear]);

  // Ativa loading visível ao trocar filtro (ignora mount inicial)
  const isMounted = useRef(false);
  useEffect(() => {
    if (!isMounted.current) {
      isMounted.current = true;
      return;
    }
    setFilterLoading(true);
  }, [filterMonth, filterYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Persistir ordenação no localStorage
  const handleSortChange = useCallback((key: SortKey) => {
    setSortKey(key);
    localStorage.setItem(SORT_STORAGE_KEY, key);
  }, []);

  const handleDirChange = useCallback((dir: SortDirection) => {
    setSortDir(dir);
    localStorage.setItem(SORT_DIR_STORAGE_KEY, dir);
  }, []);

  // Atualizar dados (re-lê da base, sem chamar Shopify)
  const handleRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    await loadData();
    addToast({ message: 'Dados atualizados', type: 'success' });
  }, [refreshing, loadData, addToast]);

  // Cupom criado → recarrega da base
  const handleCouponCreated = useCallback(
    async () => {
      await loadData();
    },
    [loadData]
  );

  const handleDeleteCoupon = useCallback(
    async (coupon: Coupon) => {
      const confirmed = await confirm({
        title: 'Excluir Cupom',
        message: `Tem certeza que deseja excluir o cupom "${coupon.code}"? Esta ação não pode ser desfeita.`,
        confirmText: 'Excluir',
        cancelText: 'Cancelar',
        type: 'danger',
      });

      if (!confirmed) return;

      setDeletingCouponId(coupon.id);
      try {
        const res = await fetch('/api/coupons', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: coupon.id }),
        });

        if (!res.ok) {
          const errorData = await res.json().catch(() => null);
          throw new Error(errorData?.error || 'Erro ao excluir cupom');
        }

        setData((prev) => {
          if (!prev) return prev;

          const removed = prev.coupons.find((item) => item.coupon.id === coupon.id);
          if (!removed) return prev;

          return {
            coupons: prev.coupons.filter((item) => item.coupon.id !== coupon.id),
            totals: {
              totalUses: prev.totals.totalUses - removed.totalUses,
              totalRevenue: prev.totals.totalRevenue - removed.totalRevenue,
              totalDiscount: prev.totals.totalDiscount - removed.totalDiscount,
              totalCommission: prev.totals.totalCommission - removed.totalCommission,
              totalCommissionPending: prev.totals.totalCommissionPending - removed.totalCommissionPending,
              monthlyUses: prev.totals.monthlyUses - removed.monthlyUses,
              monthlyRevenue: prev.totals.monthlyRevenue - removed.monthlyRevenue,
              monthlyDiscount: prev.totals.monthlyDiscount - removed.monthlyDiscount,
              monthlyCommission: prev.totals.monthlyCommission - removed.monthlyCommission,
              monthlyCommissionPending: prev.totals.monthlyCommissionPending - removed.monthlyCommissionPending,
            },
          };
        });

        addToast({
          message: `Cupom ${coupon.code} excluído com sucesso.`,
          type: 'success',
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Erro ao excluir cupom.';
        addToast({ message, type: 'error' });
      } finally {
        setDeletingCouponId(null);
      }
    },
    [confirm, addToast]
  );

  const totals = data?.totals;
  const sortedCoupons = useMemo(
    () => sortCoupons(data?.coupons ?? [], sortKey, sortDir),
    [data?.coupons, sortKey, sortDir]
  );

  // Afiliados que têm cupom, para o filtro (+ opção "Sem afiliado")
  const affiliateOptions = useMemo(() => {
    const byId = new Map<string, string>();
    for (const cs of data?.coupons ?? []) {
      if (cs.coupon.affiliate_id && cs.affiliate) byId.set(cs.coupon.affiliate_id, cs.affiliate.name);
    }
    const options = [...byId].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
    return [{ value: NO_AFFILIATE, label: 'Sem afiliado' }, ...options];
  }, [data?.coupons]);

  const visibleCoupons = useMemo(() => {
    const term = codeFilter.trim().toUpperCase();
    return sortedCoupons.filter(
      (cs) =>
        (!term || cs.coupon.code.toUpperCase().includes(term)) &&
        (!affiliateFilter ||
          (affiliateFilter === NO_AFFILIATE ? !cs.coupon.affiliate_id : cs.coupon.affiliate_id === affiliateFilter))
    );
  }, [sortedCoupons, codeFilter, affiliateFilter]
  );

  const displayMonthName = MONTHS[filterMonth - 1];

  return (
    <div className='cupons-page'>
      <div>
        <h2 className='page-title'>Cupons</h2>
        <p className='page-subtitle'>
          Gerencie seus cupons e acompanhe o desempenho de cada um.
        </p>
      </div>

      {/* ── Card de Ações ─────────────────── */}
      <div className='cupons-actions-card'>
        <div className='cupons-actions-left'>
          <FontAwesomeIcon icon={faTicket} className='cupons-actions-icon' />
          <div>
            <h3 className='cupons-actions-title'>Ações e Filtros</h3>
            <p className='cupons-actions-subtitle'>
              Filtre por mês ou cadastre um novo cupom
            </p>
          </div>
        </div>
        <div className='cupons-actions-right'>
          <div className='cupons-actions-filters'>
            <Select
              options={monthOptions}
              value={filterMonth}
              onChange={(val) => {
                if (val) setFilterMonth(Number(val));
              }}
              clearable={false}
              className='min-w-[130px]'
            />
            <Select
              options={yearOptions}
              value={filterYear}
              onChange={(val) => {
                if (val) setFilterYear(Number(val));
              }}
              clearable={false}
              className='min-w-[100px]'
            />
          </div>
          <div className='cupons-actions-buttons'>
            <button
              className='ui-button w-fit ui-button--info dash-sync-btn'
              onClick={handleRefresh}
              disabled={refreshing}
              id='coupons-refresh-btn'
            >
              {refreshing ? (
                <span className='dash-sync-spinner' />
              ) : (
                <FontAwesomeIcon icon={faArrowsRotate} />
              )}
              <span>{refreshing ? 'Atualizando...' : 'Atualizar'}</span>
            </button>
            <button
              className='ui-button w-fit ui-button--success dash-sync-btn'
              onClick={() => setCreateModalOpen(true)}
              id='coupons-create-btn'
            >
              <FontAwesomeIcon icon={faPlus} />
              <span>Novo Cupom</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Área de dados com overlay de filtro ─ */}
      <div className='cupons-data-area'>
        {filterLoading && (
          <div className='cupons-filter-overlay'>
            <div className='cupons-filter-spinner' />
            <span>Carregando {displayMonthName} {filterYear}…</span>
          </div>
        )}

        {/* ── Totais ────────────────────────── */}
        {totals && (
          <div className={`cupons-totals-section${filterLoading ? ' cupons-data-area--loading' : ''}`}>
            {/* Mês em destaque */}
            <p className='cupons-totals-section-label'>
              <FontAwesomeIcon icon={faCalendarDay} />
              {displayMonthName} {filterYear}
            </p>
            <div className='metric-grid'>
              <MetricCard icon={faBagShopping} tone='amber' label='Usos no mês' value={formatNumber(totals.monthlyUses)} />
              <MetricCard icon={faChartBar} tone='green' label='Receita no mês' value={formatCurrency(totals.monthlyRevenue)} />
              <MetricCard icon={faCalendarCheck} tone='pink' label='Descontos no mês' value={formatCurrency(totals.monthlyDiscount)} />
              <MetricCard icon={faHandHoldingDollar} tone='blue' variant='highlight' label='Comissões no mês' value={formatCurrency(totals.monthlyCommission)} hint={formatCommissionSplit(totals.monthlyCommission, totals.monthlyCommissionPending)} />
            </div>

            {/* Totais gerais (secundários) */}
            <p className='cupons-totals-section-label cupons-totals-section-label--secondary'>
              <FontAwesomeIcon icon={faCoins} />
              Total geral
            </p>
            <div className='metric-grid metric-grid--compact'>
              <MetricCard variant='compact' icon={faBagShopping} tone='amber' label='Usos totais' value={formatNumber(totals.totalUses)} />
              <MetricCard variant='compact' icon={faCoins} tone='green' label='Receita total' value={formatCurrency(totals.totalRevenue)} />
              <MetricCard variant='compact' icon={faPercent} tone='pink' label='Descontos totais' value={formatCurrency(totals.totalDiscount)} />
              <MetricCard variant='compact' icon={faHandHoldingDollar} tone='blue' label='Comissões totais' value={formatCurrency(totals.totalCommission)} hint={formatCommissionSplit(totals.totalCommission, totals.totalCommissionPending)} />
            </div>
          </div>
        )}

        {/* ── Ordenação + Lista de Cupons ──── */}
        {!loading && sortedCoupons.length > 0 && (
          <div className={`cupons-sort-container${filterLoading ? ' cupons-data-area--loading' : ''}`}>
            <div className='cupons-sort-bar'>
              <div className='cupons-sort-label'>
                <FontAwesomeIcon icon={faArrowDownWideShort} />
                <span>Ordenar por</span>
              </div>
              <div className='cupons-sort-options'>
                {SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    className={`cupons-sort-chip ${sortKey === opt.key ? 'cupons-sort-chip--active' : ''}`}
                    onClick={() => handleSortChange(opt.key)}
                  >
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className='grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_2fr_1fr] [&_.input-field-container]:mb-0'>
              <Input
                label='Código do cupom'
                placeholder='Ex.: CHANEL'
                value={codeFilter}
                onChange={(e) => setCodeFilter(e.target.value)}
                icon={<FontAwesomeIcon icon={faSearch} />}
              />
              <Select
                label='Afiliado'
                placeholder='Todos os afiliados'
                options={affiliateOptions}
                value={affiliateFilter}
                onChange={(val) => setAffiliateFilter((val as string | null) ?? null)}
                icon={<FontAwesomeIcon icon={faUser} />}
              />
              <Select
                label='Ordem'
                options={sortDirOptions}
                value={sortDir}
                onChange={(val) => handleDirChange(val as SortDirection)}
                clearable={false}
              />
            </div>
          </div>
        )}

        {loading ? (
          <div className='cupons-loading-grid'>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className='coupon-card cupons-card-skeleton'>
                <Skeleton width="110px" height="22px" />
                <Skeleton width="160px" height="14px" />
                <div className='coupon-card-stats'>
                  {[1, 2, 3, 4].map((j) => <Skeleton key={j} width="80px" height="34px" />)}
                </div>
                <Skeleton width="100%" height="14px" />
              </div>
            ))}
          </div>
        ) : sortedCoupons.length === 0 ? (
          <div className='cupons-empty'>
            <FontAwesomeIcon icon={faTicket} className='cupons-empty-icon' />
            <p>Nenhum cupom cadastrado ainda.</p>
            <button
              className='ui-button w-fit ui-button--success'
              onClick={() => setCreateModalOpen(true)}
            >
              <FontAwesomeIcon icon={faPlus} />
              Cadastrar primeiro cupom
            </button>
          </div>
        ) : (
          visibleCoupons.length === 0 ? (
            <div className='cupons-empty'>
              <FontAwesomeIcon icon={faSearch} className='cupons-empty-icon' />
              <p>Nenhum cupom encontrado com esses filtros.</p>
              <button
                className='ui-button w-fit ui-button--transparent'
                onClick={() => { setCodeFilter(''); setAffiliateFilter(null); }}
              >
                Limpar filtros
              </button>
            </div>
          ) : (
          <div className={`coupon-grid${filterLoading ? ' cupons-data-area--loading' : ''}`}>
            {visibleCoupons.map((cs) => (
              <CouponCard
                key={cs.coupon.id}
                stats={cs}
                monthName={`${displayMonthName} ${filterYear}`}
                deleting={deletingCouponId === cs.coupon.id}
                onEdit={() => setEditingCoupon(cs.coupon)}
                onDelete={() => handleDeleteCoupon(cs.coupon)}
              />
            ))}
          </div>
          )
        )}
      </div>

      {/* ── Modal de Cadastro ─────────────── */}
      <CouponCreateModal
        isOpen={createModalOpen || !!editingCoupon}
        couponToEdit={editingCoupon}
        onClose={() => {
          setCreateModalOpen(false);
          setEditingCoupon(null);
        }}
        onCouponCreated={handleCouponCreated}
      />
    </div>
  );
}

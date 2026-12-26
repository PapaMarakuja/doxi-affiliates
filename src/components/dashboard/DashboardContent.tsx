'use client';

import { useState, useEffect, useCallback } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faTicket,
  faCoins,
  faCalendarDay,
  faBagShopping,
  faArrowsRotate,
  faCircleCheck,
  faCircleExclamation,
  faChartSimple,
  faCloudArrowDown,
  faCopy,
  faRocket,
} from '@fortawesome/free-solid-svg-icons';
import type { DashboardData, Affiliate, Coupon } from '@/src/types';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { useToast } from '@/src/contexts/ToastContext';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { DashboardCharts } from './DashboardCharts';
import { AdminOverview } from './AdminOverview';
import { AchievementsHome, FirstSteps } from './AffiliateHome';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { MetricCard, type MetricTone, type MetricVariant } from '@/src/components/ui/MetricCard';
import { formatCommissionSplit, formatCurrency, formatDate, formatNumber, getAffiliateLink, getFeaturedCoupon } from '@/src/lib/utils';

// ── Helpers ────────────────────────────────────────────────────────────────────


const AFFILIATE_VISIBLE_STATS = new Set([
  'coupon-sales',
  'total-commissions',
  'monthly-commissions',
]);

export default function DashboardContent() {
  const { addToast } = useToast();
  const { navigate } = useNavigation();
  const [syncing, setSyncing] = useState(false);
  const [fullSyncing, setFullSyncing] = useState(false);
  const [lastSyncSuccess, setLastSyncSuccess] = useState(false);
  const [dashData, setDashData] = useState<DashboardData | null>(null);
  const [benefitsData, setBenefitsData] = useState<{ affiliate: Affiliate; coupons: Coupon[] } | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);

  const fetchBenefits = useCallback(async () => {
    try {
      const res = await fetch('/api/affiliates/me/benefits');
      if (res.ok) {
        const json = await res.json();
        setBenefitsData(json.data);
      }
    } catch (error) {
      console.error('Error fetching benefits:', error);
    }
  }, []);

  // Carrega dados do dashboard na montagem (sem sincronizar)
  useEffect(() => {
    async function loadInitialData() {
      try {
        const res = await fetch('/api/sync');
        if (res.ok) {
          const json = await res.json();
          if (json.data) {
            setDashData(json.data);
            if (!json.data.isAdmin) {
              fetchBenefits();
            }
          }
        }
      } catch {
        // Silencioso — dados não carregados
      } finally {
        setInitialLoading(false);
      }
    }
    loadInitialData();
  }, [fetchBenefits]);

  const isAdmin = dashData?.isAdmin ?? false;

  async function handleSync() {
    if (syncing || fullSyncing) return;

    setSyncing(true);
    setLastSyncSuccess(false);

    try {
      const res = await fetch('/api/sync', { method: 'POST' });
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setDashData(json.data);
          setLastSyncSuccess(true);
        }
      }
    } catch (error) {
      console.error(error);
    } finally {
      setSyncing(false);
    }
  }

  async function handleFullSync() {
    if (fullSyncing || syncing) return;

    setFullSyncing(true);
    setLastSyncSuccess(false);

    try {
      const res = await fetch('/api/sync/full', { method: 'POST' });
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setDashData(json.data);
          setLastSyncSuccess(true);
        }
      } else {
        const json = await res.json();
        console.error('Full sync error:', json.error);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setFullSyncing(false);
    }
  }


  // Stats derivados dos dados reais
  const stats: { id: string; label: string; icon: IconDefinition; value: string; tone: MetricTone; variant?: MetricVariant; hint?: React.ReactNode }[] = [
    {
      id: 'active-coupons',
      label: 'Cupons Ativos',
      icon: faTicket,
      value: dashData ? formatNumber(dashData.stats.activeCoupons) : '—',
      tone: 'pink',
    },
    {
      id: 'coupon-sales',
      label: 'Vendas Totais',
      icon: faBagShopping,
      value: dashData ? formatNumber(dashData.stats.couponSales) : '—',
      tone: 'amber',
    },
    {
      id: 'total-revenue',
      label: 'Receita Total',
      icon: faChartSimple,
      value: dashData ? formatCurrency(dashData.stats.totalRevenue) : '—',
      tone: 'navy',
    },
    {
      id: 'monthly-revenue',
      label: 'Receita do Mês',
      icon: faChartSimple,
      value: dashData ? formatCurrency(dashData.stats.monthlyRevenue) : '—',
      tone: 'navy',
    },
    {
      id: 'total-commissions',
      label: 'Comissões Totais',
      icon: faCoins,
      value: dashData ? formatCurrency(dashData.stats.commissionsPaid + dashData.stats.commissionsPending) : '—',
      hint: dashData && (
        <dl className='stat-card-split'>
          <div><dt>Pago</dt><dd>{formatCurrency(dashData.stats.commissionsPaid)}</dd></div>
          <div><dt>Pendente</dt><dd>{formatCurrency(dashData.stats.commissionsPending)}</dd></div>
          {dashData.stats.commissionsBonus > 0 && (
            <div><dt>Inclui bônus</dt><dd>{formatCurrency(dashData.stats.commissionsBonus)}</dd></div>
          )}
        </dl>
      ),
      tone: 'green',
      variant: 'highlight',
    },
    {
      id: 'monthly-commissions',
      label: 'Comissões do Mês',
      icon: faCalendarDay,
      value: dashData ? formatCurrency(dashData.stats.monthlyCommissions) : '—',
      hint: dashData ? formatCommissionSplit(dashData.stats.monthlyCommissions, dashData.stats.monthlyCommissionsPending) : undefined,
      tone: 'blue',
    },
  ];
  const visibleStats = isAdmin
    ? stats
    : stats.filter((stat) => AFFILIATE_VISIBLE_STATS.has(stat.id));


  const featuredCoupon = getFeaturedCoupon(benefitsData?.coupons ?? []);

  const handleCopyLink = () => {
    if (!featuredCoupon) return;
    navigator.clipboard.writeText(getAffiliateLink(featuredCoupon.code));
    addToast({ message: "Link de indicação copiado com sucesso!", type: "success" });
  };

  return (
    <div className='dash-page'>
      <div className='metric-grid metric-grid--3'>
        {visibleStats.map((stat) => (
          <MetricCard
            key={stat.id}
            icon={stat.icon}
            label={stat.label}
            tone={stat.tone}
            variant={stat.variant}
            loading={initialLoading}
            value={stat.value}
            hint={stat.hint}
          />
        ))}
      </div>

      {dashData && !isAdmin && (
        <>
          <FirstSteps hasSales={dashData.stats.couponSales > 0} />
          <AchievementsHome />
        </>
      )}

      {/* CARD DE DIVULGAÇÃO DO LINK DE AFILIADO */}
      {(initialLoading || (!isAdmin && featuredCoupon)) && (
        <Card className="transition-all duration-300">
          {initialLoading ? (
            <div className="dash-link-card-body">
              <div className="dash-link-card-info w-full">
                <div className="dash-link-card-header">
                  <Skeleton width="52px" height="52px" borderRadius="50%" />
                  <div className="flex-1">
                    <Skeleton width="60%" height="24px" className="mb-2" />
                    <Skeleton width="40%" height="16px" />
                  </div>
                </div>
                <div className="mt-4 flex flex-col gap-2">
                  <Skeleton width="100%" height="16px" />
                  <Skeleton width="90%" height="16px" />
                  <Skeleton width="50%" height="16px" />
                </div>
              </div>
              <div className="dash-link-card-action-zone">
                <Skeleton width="120px" height="16px" className="mb-2" />
                <Skeleton width="100%" height="48px" borderRadius="12px" />
                <Skeleton width="150px" height="16px" className="mt-2" />
              </div>
            </div>
          ) : (
            featuredCoupon && (
              <div className="dash-link-card-body">
                <div className="dash-link-card-info">
                  <div className="dash-link-card-header">
                    <div className="dash-link-card-icon-circle">
                      <FontAwesomeIcon icon={faRocket} />
                    </div>
                    <div>
                      <h3 className="dash-link-card-title flex flex-wrap items-center gap-2">
                        Facilite suas indicações com seu Link Exclusivo!
                      </h3>
                      <p className="dash-link-card-subtitle">
                        Compartilhe seu link personalizado e aumente suas chances de conversão.
                      </p>
                    </div>
                  </div>

                  <div className="dash-link-card-description mt-2 flex flex-col gap-2.5">
                    <p>
                      Para te ajudar a divulgar e vender mais, criamos um link de indicação personalizado para você!
                    </p>
                    <p>
                      Quando um cliente clica no seu link, o cupom <strong className="text-brand">{featuredCoupon.code}</strong> é <strong className="text-brand">aplicado automaticamente</strong> assim que ele adiciona um produto ao carrinho, sem precisar digitar nada.
                    </p>
                    <p>
                      Toda compra feita com o seu cupom gera comissão para você!
                    </p>
                  </div>
                </div>

                <div className="dash-link-card-action-zone">
                  <span className="dash-link-card-action-label">Seu Link de Afiliado:</span>
                  <div
                    className="dash-link-copy-container"
                    onClick={handleCopyLink}
                    title="Clique para copiar o link"
                  >
                    <code className="dash-link-code-text">
                      doxiwear.com/discount/{featuredCoupon.code}
                    </code>
                    <button className="dash-link-copy-btn">
                      <FontAwesomeIcon icon={faCopy} />
                      <span>Copiar</span>
                    </button>
                  </div>
                  <div className="dash-link-card-badge">
                    <FontAwesomeIcon icon={faCircleCheck} className="mr-1.5 text-xs" />
                    Cupom aplicado automaticamente
                  </div>
                  <Button type="button" outline onClick={() => navigate('/divulgar')}>Pegar fotos e legendas prontas</Button>
                </div>
              </div>
            )
          )}
        </Card>
      )}

      <DashboardCharts data={dashData?.chartMonthly ?? []} loading={initialLoading} />


      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="icon-tile icon-tile--sm">
              <FontAwesomeIcon icon={faArrowsRotate} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-main">Pedidos da loja</p>
              <p className="text-xs text-muted">
                {dashData?.lastSyncedAt
                  ? `Última sincronização: ${formatDate(dashData.lastSyncedAt, true)}`
                  : "Ainda não sincronizado"}
              </p>
              {lastSyncSuccess && dashData?.syncResult && (
                <ul className="dash-sync-status-list mt-2">
                  {dashData.syncResult.shopify && (
                    <li className={`dash-sync-item ${dashData.syncResult.shopify.error ? "dash-sync-item--error" : "dash-sync-item--success"}`}>
                      <FontAwesomeIcon icon={dashData.syncResult.shopify.error ? faCircleExclamation : faCircleCheck} />
                      <span>
                        <strong>Shopify</strong>
                        {dashData.syncResult.shopify.error
                          ? `: Erro — ${dashData.syncResult.shopify.error}`
                          : `: ${dashData.syncResult.shopify.newOrders} novo(s), ${dashData.syncResult.shopify.updatedOrders} atualizado(s)`}
                      </span>
                    </li>
                  )}
                  <li className={`dash-sync-item ${dashData.syncResult.nuvemshop?.error ? "dash-sync-item--error" : "dash-sync-item--success"}`}>
                    <FontAwesomeIcon icon={dashData.syncResult.nuvemshop?.error ? faCircleExclamation : faCircleCheck} />
                    <span>
                      <strong>Nuvemshop</strong>
                      {dashData.syncResult.nuvemshop?.error
                        ? `: Erro — ${dashData.syncResult.nuvemshop.error}`
                        : `: ${dashData.syncResult.nuvemshop?.newOrders ?? 0} novo(s), ${dashData.syncResult.nuvemshop?.updatedOrders ?? 0} atualizado(s)`}
                    </span>
                  </li>
                </ul>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:flex sm:shrink-0">
            {isAdmin && (
              <Button
                variant="transparent"
                outline
                size="sm"
                className="sm:w-auto"
                onClick={handleFullSync}
                loading={fullSyncing}
                disabled={syncing}
                title="Reimporta todos os pedidos desde o início. Demora mais."
                id="full-sync-btn"
              >
                {!fullSyncing && <FontAwesomeIcon icon={faCloudArrowDown} />}
                {fullSyncing ? "Importando tudo..." : "Sync completo"}
              </Button>
            )}
            <Button
              size="sm"
              className="sm:w-auto"
              onClick={handleSync}
              loading={syncing}
              disabled={fullSyncing}
              id="sync-orders-btn"
            >
              {!syncing && <FontAwesomeIcon icon={faArrowsRotate} />}
              {syncing ? "Sincronizando..." : "Sincronizar pedidos"}
            </Button>
          </div>
        </div>
      </Card>

      {isAdmin && <AdminOverview />}
    </div>
  );
}


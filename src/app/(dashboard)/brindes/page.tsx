'use client';

import React, { useState, useEffect } from 'react';
import { Card } from '@/src/components/ui/Card';
import { MetricCard, type MetricTone } from '@/src/components/ui/MetricCard';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGift,
  faLock,
  faLockOpen,
  faMedal,
  faCrown,
  faCheckCircle,
  faBagShopping,
  faChartLine,
  faSackDollar,
} from '@fortawesome/free-solid-svg-icons';
import type { AchievementDefinition, AchievementProgress, AffiliateAchievementsData } from '@/src/types/achievements';
import {
  ACHIEVEMENT_METRIC_LABELS,
  REWARD_TYPE_LABELS,
  getClaimMessage,
  getPrizeLabel,
} from '@/src/lib/achievements/achievementMappings';
import { useToast } from "@/src/contexts/ToastContext";
import { getAchievementIcon } from "@/src/lib/achievements/iconMap";
import { getProgress, hideSecrets } from "@/src/lib/achievements/progress";
import { cn, formatCurrency, formatNumber } from "@/src/lib/utils";
import { Badge } from "@/src/components/ui/Badge";
import { LastMonthPrizes } from "@/src/components/dashboard/LastMonthPrizes";
import { MedalShelf } from "@/src/components/dashboard/MedalShelf";

// Achievement color comes from the DB, so it is passed as a CSS variable.
const rewardColorStyle = (colorHex: string | null | undefined) =>
  ({ "--reward-color": colorHex || "var(--info)" }) as React.CSSProperties;

export default function BrindesPage() {
  const [stats, setStats] = useState<AffiliateAchievementsData['stats']>({ totalSales: 0, totalCommission: 0, monthSales: 0 });
  const [loading, setLoading] = useState(true);

  const [definitions, setDefinitions] = useState<AchievementDefinition[]>([]);
  const [progress, setProgress] = useState<AchievementProgress[]>([]);
  const [lastMonth, setLastMonth] = useState<AchievementProgress[]>([]);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedReward, setSelectedReward] = useState<AchievementDefinition | null>(
    null
  );
  const [claimingRewardId, setClaimingRewardId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch('/api/achievements');
        if (!res.ok) throw new Error('Erro ao buscar conquistas');
        const { data }: { data: AffiliateAchievementsData | AchievementDefinition[] } = await res.json();
        // Admin recebe só a lista (não tem vendas próprias): vê a prévia de quem está começando
        if (Array.isArray(data)) {
          const preview = data.map((definition) => getProgress(definition, [], []));
          setDefinitions(hideSecrets(data, preview));
          setProgress(preview);
          return;
        }
        setDefinitions(data.definitions);
        setProgress(data.progress);
        setLastMonth(data.lastMonth);
        setStats(data.stats);
      } catch (err) {
        console.error('Erro ao buscar dados:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const progressOf = (reward: AchievementDefinition): AchievementProgress =>
    progress.find((p) => p.achievement_id === reward.id) ?? getProgress(reward, [], []);

  const { addToast } = useToast();

  const handleClaim = async (reward: AchievementDefinition) => {
    try {
      setClaimingRewardId(reward.id);

      const res = await fetch('/api/achievements/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ achievement_id: reward.id }),
      });

      if (res.ok) {
        setProgress((prev) => prev.map((p) => (p.achievement_id === reward.id ? { ...p, claimed: true } : p)));

        setSelectedReward(reward);
        setIsModalOpen(true);
      } else {
        const err = await res.json();
        addToast({ message: err.error || 'Erro ao resgatar o prêmio.', type: 'error' });
      }
    } catch (err) {
      console.error(err);
      addToast({ message: 'Erro de conexão ao resgatar o prêmio.', type: 'error' });
    } finally {
      setClaimingRewardId(null);
    }
  };

  /** Pra resgatar primeiro, depois as mais perto, e as já resgatadas no fim. */
  const getSortedRewards = (rewards: AchievementDefinition[]) => {
    const rank = (reward: AchievementDefinition) => {
      const { value, claimed } = progressOf(reward);
      return claimed ? -1 : Math.min(1, value / reward.goal);
    };
    return [...rewards].sort((a, b) => rank(b) - rank(a) || a.goal - b.goal);
  };


  const renderRewardCard = (reward: AchievementDefinition) => {
    const { value: currentValue, unlocked: isUnlocked, claimed: isClaimed, secret: isSecret, medals } = progressOf(reward);
    const isBadge = reward.reward_type === 'badge';
    const percent = Math.min(100, (currentValue / reward.goal) * 100);
    const isCurrency = reward.metric.includes('commission');

    const prizeValue = reward.reward_type === 'bonus_cash' ? formatCurrency(reward.reward_value) : getPrizeLabel(reward);
    const prizeIcon = reward.reward_type === 'bonus_cash'
      ? faSackDollar
      : reward.reward_type === 'coupon'
        ? faBagShopping
        : faMedal;

    return (
      <Card
        key={reward.id}
        className={cn('reward-card', isUnlocked && 'reward-card--unlocked')}
        style={rewardColorStyle(reward.color_hex)}
      >
        <Badge className="reward-status">
          <FontAwesomeIcon icon={isUnlocked ? faLockOpen : faLock} />
          {isClaimed ? (isBadge ? 'Conquistada' : 'Resgatado') : isUnlocked ? 'Liberado!' : 'A Caminho'}
        </Badge>

        {isSecret && (
          <div className="reward-mystery">
            <FontAwesomeIcon icon={faGift} />
          </div>
        )}

        <div className={cn('reward-body', isSecret && 'reward-body--blurred')}>
          <div className="reward-icon">
            <FontAwesomeIcon icon={getAchievementIcon(reward.icon_key)} />
          </div>

          <h4 className="mb-2 text-lg font-bold text-main">{reward.title}</h4>
          <p className="mb-4 text-sm text-muted">{reward.description}</p>

          <div className={`reward-prize reward-prize--${reward.reward_type}`}>
            <div className="reward-prize-icon">
              <FontAwesomeIcon icon={prizeIcon} />
            </div>
            <div className="min-w-0">
              <div className="text-xs leading-tight text-muted">
                {REWARD_TYPE_LABELS[reward.reward_type]}
              </div>
              <div className="reward-prize-value first-letter:uppercase">{isSecret ? 'Valor surpresa' : prizeValue}</div>
            </div>
          </div>
          <p className="mb-4 flex items-center gap-2 text-xs text-muted">
            <FontAwesomeIcon icon={faMedal} />
            {medals.length === 0 ? 'Vale 1 medalha' : medals.length === 1 ? 'Você tem 1 medalha desta' : `Você tem ${medals.length} medalhas desta`}
          </p>
        </div>

        <div className="relative z-[2] mt-auto">
          {isUnlocked && !isClaimed ? (
            <Button
              className="reward-claim-btn gap-2"
              onClick={() => handleClaim(reward)}
              loading={claimingRewardId === reward.id}
              disabled={claimingRewardId === reward.id}
            >
              <FontAwesomeIcon icon={faGift} />
              Resgatar meu Presente
            </Button>
          ) : isClaimed ? (
            <Button disabled className="reward-claim-btn gap-2">
              <FontAwesomeIcon icon={faCheckCircle} />
              {isBadge ? 'Medalha na estante' : 'Conquista Resgatada'}
            </Button>
          ) : (
            <div>
              <div className="mb-1.5 flex justify-between text-[13px]">
                <span className="text-muted">Seu avanço</span>
                <span className="font-bold text-main">
                  {isCurrency ? formatCurrency(currentValue) : formatNumber(currentValue)}{' '}
                  / {isCurrency ? formatCurrency(reward.goal) : formatNumber(reward.goal)}{' '}
                  {isCurrency ? '' : 'vendas'}
                </span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${percent}%` }} />
              </div>
            </div>
          )}
        </div>
      </Card>
    );
  };

  const renderRewardSection = (title: string, tag: string, rewards: AchievementDefinition[]) => {
    if (rewards.length === 0) return null;
    return (
      <section>
        <div className="mb-5 flex flex-wrap items-baseline gap-3">
          <h3 className="section-title text-xl">{title}</h3>
          <span className="rewards-section-tag">{tag}</span>
        </div>

        <div className='grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4'>
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="flex h-[300px] flex-col p-6">
                <Skeleton circle width="64px" height="64px" className="mb-4" />
                <Skeleton width="60%" height="24px" className="mb-2" />
                <Skeleton width="90%" height="16px" className="mb-4" />
                <Skeleton width="100%" height="44px" className="mt-auto" />
              </Card>
            ))
            : getSortedRewards(rewards).map(renderRewardCard)}
        </div>
      </section>
    );
  };

  const missions = definitions.filter((d) => d.reset_period !== 'never');
  const achievementsSales = definitions.filter(
    (d) => d.reset_period === 'never' && d.metric === 'total_conversions'
  );
  const achievementsCommission = definitions.filter(
    (d) => d.reset_period === 'never' && d.metric === 'total_commission'
  );

  const quickStats: { icon: IconDefinition; tone: MetricTone; label: string; value: string }[] = [
    { icon: faBagShopping, tone: 'amber', label: 'Vendas Totais', value: formatNumber(stats.totalSales) },
    { icon: faSackDollar, tone: 'green', label: 'Comissão Total', value: formatCurrency(stats.totalCommission) },
    { icon: faChartLine, tone: 'purple', label: 'Vendas no Mês', value: formatNumber(stats.monthSales) },
  ];

  return (
    <div className='flex flex-col gap-8'>
      <Card className="rewards-hero p-6 sm:p-8">
        <div className="mb-8 flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:gap-6 sm:text-left">
          <div className="rewards-hero-icon">
            <FontAwesomeIcon icon={faCrown} />
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="page-title">Clube de Recompensas</h2>
            <p className="section-desc text-[15px]">
              Aproveite nossos bônus a cada ciclo e resgate presentes incríveis conforme
              você cresce com a Doxi!
            </p>
          </div>
        </div>

        <div className="metric-grid metric-grid--compact">
          {quickStats.map((stat) => (
            <MetricCard key={stat.label} variant="compact" icon={stat.icon} tone={stat.tone} label={stat.label} loading={loading} value={stat.value} />
          ))}
        </div>
      </Card>

      <LastMonthPrizes data={{ definitions, lastMonth }} onChange={setLastMonth} />

      {!loading && <MedalShelf definitions={definitions} progress={progress} />}

      {renderRewardSection('Bônus Extras do Ciclo', 'Recomeça todo dia 1° do mês', missions)}
      {renderRewardSection('Prêmios por Quantidade de Vendas', 'Seus presentes vitalícios', achievementsSales)}
      {renderRewardSection('Prêmios por Comissões Acumuladas', 'Seus presentes vitalícios', achievementsCommission)}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title='Parabéns, você conseguiu!'
        size='md'
      >
        {selectedReward && (
          <div className="py-5 text-center" style={rewardColorStyle(selectedReward.color_hex)}>
            <div className="reward-icon reward-icon--active mx-auto mb-6 h-20 w-20 text-4xl">
              <FontAwesomeIcon icon={faCheckCircle} />
            </div>

            <h3 className="mb-3 text-[22px] font-bold text-main">
              Você liberou: {selectedReward.title}
            </h3>

            <p className="mb-6 text-[15px] leading-normal text-muted">
              {getClaimMessage(selectedReward.reward_type, selectedReward.reward_value)}
            </p>

            <div className="soft-panel mb-6">
              <span className="metric-label">Meta Atingida</span>
              <div className="mt-1 text-lg font-bold text-main">
                {ACHIEVEMENT_METRIC_LABELS[selectedReward.metric] ||
                  selectedReward.metric}
                :{' '}
                {selectedReward.metric.includes('commission')
                  ? formatCurrency(selectedReward.goal)
                  : formatNumber(selectedReward.goal)}
              </div>
            </div>

            <Button onClick={() => setIsModalOpen(false)}>
              Perfeito, valeu!
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

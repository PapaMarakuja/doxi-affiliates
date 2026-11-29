'use client';

import { faPen, faTrash } from '@fortawesome/free-solid-svg-icons';
import { ActionButton, RowActions } from '@/src/components/ui/ActionButton';
import { Badge } from '@/src/components/ui/Badge';
import { cn, formatCurrency, formatNumber } from '@/src/lib/utils';
import type { CouponStats } from '@/src/app/api/coupons/stats/route';

interface CouponCardProps {
  stats: CouponStats;
  monthName: string;
  deleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

export function CouponCard({ stats, monthName, deleting, onEdit, onDelete }: CouponCardProps) {
  const { coupon, affiliate } = stats;
  const plural = (n: number, word: string) => `${formatNumber(n)} ${word}${n === 1 ? '' : 's'}`;

  const meta = [
    affiliate ? affiliate.name : 'Sem afiliado',
    coupon.discount_percentage !== null ? `${coupon.discount_percentage}% de desconto` : null,
    affiliate?.commission_rate ? `${affiliate.commission_rate}% de comissão` : null,
  ].filter(Boolean);

  return (
    <article className={cn('coupon-card', !coupon.active && 'coupon-card--inactive')}>
      <header className='coupon-card-head'>
        <div className='min-w-0'>
          <div className='flex flex-wrap items-center gap-2'>
            <h3 className='coupon-card-code'>{coupon.code}</h3>
            {!coupon.active && <Badge tone='neutral'>Inativo</Badge>}
          </div>
          <p className='coupon-card-meta'>{meta.join(' · ')}</p>
        </div>
        <RowActions>
          <ActionButton icon={faPen} tone='info' label={`Editar cupom ${coupon.code}`} onClick={onEdit} />
          <ActionButton icon={faTrash} tone='danger' label={`Excluir cupom ${coupon.code}`} loading={deleting} onClick={onDelete} />
        </RowActions>
      </header>

      <section>
        <p className='coupon-card-period'>{monthName}</p>
        <dl className='coupon-card-stats'>
          <div>
            <dt>Vendas</dt>
            <dd>{formatCurrency(stats.monthlyRevenue)}</dd>
          </div>
          <div>
            <dt>Comissão</dt>
            <dd className={affiliate ? 'coupon-card-commission' : 'text-muted'}>
              {affiliate ? formatCurrency(stats.monthlyCommission) : '—'}
            </dd>
          </div>
          <div>
            <dt>Usos</dt>
            <dd>{formatNumber(stats.monthlyUses)}</dd>
          </div>
          <div>
            <dt>Descontos</dt>
            <dd>{formatCurrency(stats.monthlyDiscount)}</dd>
          </div>
        </dl>
      </section>

      <footer className='coupon-card-foot'>
        <span className='coupon-card-foot-label'>Desde o início</span>
        <span>
          {formatCurrency(stats.totalRevenue)} em vendas · {plural(stats.totalUses, 'uso')}
          {affiliate && <> · <strong className='coupon-card-commission'>{formatCurrency(stats.totalCommission)}</strong> de comissão</>}
        </span>
      </footer>
    </article>
  );
}

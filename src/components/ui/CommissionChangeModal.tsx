"use client";

import React, { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Modal } from "@/src/components/ui/Modal";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { useToast } from "@/src/contexts/ToastContext";
import { addDays, cn, formatCurrency, formatDate, formatNumber, getErrorMessage, todayLocal } from "@/src/lib/utils";
import type { CommissionRateChange } from "@/src/types";

const ESTIMATE_DAYS = 90;
/** Com menos histórico que isso, a média por mês seria chute. */
const MIN_ESTIMATE_DAYS = 30;

/** Média por mês das vendas recentes, com a % de hoje e com a nova. */
interface MonthlyEstimate {
  key: string;
  sales: number;
  days: number;
  current: number;
  next: number;
  failed?: boolean;
}

const countSales = (count: number) => (count === 1 ? "1 venda" : `${formatNumber(count)} vendas`);

interface CommissionChangeModalProps {
  isOpen: boolean;
  onClose: () => void;
  affiliateId: string;
  affiliateName: string;
  currentRate: number;
  newRate: number;
  /** YYYY-MM-DD: vendas antes disso não contam comissão. */
  minDate: string;
  onSaved: (startsOn: string) => void;
}

export async function postCommissionRate(
  affiliateId: string,
  body: { rate: number; starts_on: string; preview: boolean },
  signal?: AbortSignal
): Promise<CommissionRateChange> {
  const res = await fetch(`/api/admin/affiliates/${affiliateId}/commission-rate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const result = await res.json().catch(() => null);
  if (!res.ok) throw new Error(result?.error || "Erro ao mudar a comissão.");
  return result.data;
}

export function CommissionChangeModal({
  isOpen, onClose, affiliateId, affiliateName, currentRate, newRate, minDate, onSaved,
}: CommissionChangeModalProps) {
  const { addToast } = useToast();
  const [startsOn, setStartsOn] = useState(todayLocal);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ key: string; change?: CommissionRateChange; error?: string } | null>(null);
  const [estimate, setEstimate] = useState<MonthlyEstimate | null>(null);

  const today = todayLocal();
  const maxDate = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
  const isValid = startsOn >= minDate && startsOn <= maxDate;
  const key = `${newRate}|${startsOn}`;
  const current = result?.key === key ? result : null; // resposta de outra data não vale

  useEffect(() => {
    if (!isOpen || !isValid) return;
    const controller = new AbortController();
    postCommissionRate(affiliateId, { rate: newRate, starts_on: startsOn, preview: true }, controller.signal)
      .then((change) => setResult({ key, change }))
      .catch((err) => {
        if (!controller.signal.aborted) setResult({ key, error: getErrorMessage(err, "Erro ao calcular o efeito.") });
      });
    return () => controller.abort();
  }, [isOpen, isValid, affiliateId, newRate, startsOn, key]);

  // As próximas vendas ainda não existem: a média vem das recentes, calculadas pelo banco com as duas %
  const estimateKey = `${affiliateId}|${currentRate}|${newRate}`;
  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    const recent = addDays(`${today}T12:00:00`, -ESTIMATE_DAYS).toLocaleDateString("sv-SE");
    const from = recent > minDate ? recent : minDate;
    const days = Math.max(1, Math.round((Date.parse(today) - Date.parse(from)) / 86_400_000));
    const preview = (rate: number) => postCommissionRate(affiliateId, { rate, starts_on: from, preview: true }, controller.signal);
    Promise.all([preview(currentRate), preview(newRate)])
      .then(([current, next]) => setEstimate({
        key: estimateKey, sales: next.sales, days, current: (current.after / days) * 30, next: (next.after / days) * 30,
      }))
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.error("[CommissionChangeModal] estimate error:", err);
        setEstimate({ key: estimateKey, sales: 0, days, current: 0, next: 0, failed: true });
      });
    return () => controller.abort();
  }, [isOpen, affiliateId, currentRate, newRate, minDate, today, estimateKey]);
  const monthly = estimate?.key === estimateKey ? estimate : null;

  /** Cada abertura começa em hoje: a data de uma mudança anterior não pode passar para a próxima. */
  const reset = () => {
    setStartsOn(todayLocal());
    setResult(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleConfirm = async () => {
    setSaving(true);
    try {
      await postCommissionRate(affiliateId, { rate: newRate, starts_on: startsOn, preview: false });
      reset();
      onSaved(startsOn);
    } catch (err) {
      addToast({ message: getErrorMessage(err, "Erro ao mudar a comissão."), type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const change = current?.change;
  const difference = change ? change.after - change.before : 0;
  const dateLabel = formatDate(startsOn);
  const replaced = change?.replaces ?? [];

  const describeNow = (effect: CommissionRateChange) => {
    if (startsOn > today) return `A mudança só começa em ${dateLabel}. Antes disso, nada muda.`;
    if (effect.sales === 0) return `Nenhuma venda foi feita desde ${dateLabel}.`;
    const total = `${countSales(effect.sales)} desde ${dateLabel}. A comissão delas`;
    if (difference === 0) return `${total} continua em ${formatCurrency(effect.after)}.`;
    const moved = `${total} vai de ${formatCurrency(effect.before)} para ${formatCurrency(effect.after)}.`;
    return difference < 0 ? `${moved} O que já foi sacado pode ser abatido do próximo saque.` : moved;
  };

  const describeNext = () => {
    if (newRate === 0) return "Vendas novas não geram comissão.";
    if (!monthly) return "Calculando a previsão...";
    if (monthly.failed) return "Não deu para calcular a previsão agora.";
    if (monthly.days < MIN_ESTIMATE_DAYS) return "Ainda não há histórico para fazer uma previsão.";
    if (monthly.sales === 0) return `Sem vendas nos últimos ${monthly.days} dias para fazer uma previsão.`;
    const before = currentRate > 0 ? ` Com ${formatNumber(currentRate)}%, seria ${formatCurrency(monthly.current)}.` : "";
    return `Previsão, não é dívida: cerca de ${formatCurrency(monthly.next)} por mês, no ritmo dos últimos ${monthly.days} dias (${countSales(monthly.sales)}).${before}`;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Mudar a comissão"
      size="lg"
      id="commission-change"
      footer={
        <>
          <Button outline onClick={handleClose} disabled={saving}>Cancelar</Button>
          <Button onClick={handleConfirm} loading={saving} disabled={!isValid || !change}>
            Mudar para {formatNumber(newRate)}%
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <p className="input-label">{affiliateName}</p>
            <p className="mt-2 flex items-center gap-3 text-3xl font-bold tabular-nums">
              <span className="text-muted">{formatNumber(currentRate)}%</span>
              <FontAwesomeIcon icon={faArrowRight} className="text-lg text-muted" />
              <span className="sr-only">para</span>
              <span className="text-main">{formatNumber(newRate)}%</span>
            </p>
          </div>
          <div>
            <Input
              id="commission-starts-on"
              autoFocus
              label="Vale para vendas feitas a partir de"
              type="date"
              min={minDate}
              max={maxDate}
              value={startsOn}
              onChange={(e) => setStartsOn(e.target.value)}
              disabled={saving}
              error={isValid ? undefined : `Escolha uma data entre ${formatDate(minDate)} e ${formatDate(maxDate)}.`}
            />
            <p className="field-note">As vendas de antes dessa data não mudam.</p>
          </div>
        </div>

        <div aria-live="polite">
          {!isValid ? null : current?.error ? (
            <div className="callout callout--danger">
              <FontAwesomeIcon icon={faTriangleExclamation} />
              <span>{current.error}</span>
            </div>
          ) : !change ? (
            <Skeleton width="100%" height="130px" />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className={cn("stat-tile", difference !== 0 && "stat-tile--warning")}>
                <h3 className="stat-tile-label text-main">Para pagar agora</h3>
                <p className="stat-tile-value tabular-nums text-main">
                  {difference === 0
                    ? "Nada a mais"
                    : `${formatCurrency(Math.abs(difference))} a ${difference > 0 ? "mais" : "menos"}`}
                </p>
                <p className="mt-2 text-sm text-pretty text-muted">{describeNow(change)}</p>
              </div>
              <div className="stat-tile">
                <h3 className="stat-tile-label text-main">Quando sair uma venda nova</h3>
                <p className="stat-tile-value tabular-nums">
                  {newRate > 0 ? `${formatNumber(newRate)}% da venda` : "Sem comissão"}
                </p>
                <p className="mt-2 text-sm text-pretty text-muted">{describeNext()}</p>
              </div>
            </div>
          )}
        </div>

        {replaced.length > 0 && (
          <p className="text-sm text-muted">
            Substitui {replaced.map((r) => `${formatNumber(r.rate)}% a partir de ${formatDate(r.starts_on)}`).join(", ")}.
          </p>
        )}
      </div>
    </Modal>
  );
}

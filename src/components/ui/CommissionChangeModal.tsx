"use client";

import React, { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faCircleInfo, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Modal } from "@/src/components/ui/Modal";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { useToast } from "@/src/contexts/ToastContext";
import { formatCurrency, formatDate, formatNumber, getErrorMessage, todayLocal } from "@/src/lib/utils";
import type { CommissionRateChange } from "@/src/types";

interface CommissionChangeModalProps {
  isOpen: boolean;
  onClose: () => void;
  affiliateId: string;
  affiliateName: string;
  currentRate: number;
  newRate: number;
  /** YYYY-MM-DD: vendas antes disso não contam comissão. */
  minDate: string;
  onSaved: () => void;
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

  const handleConfirm = async () => {
    setSaving(true);
    try {
      await postCommissionRate(affiliateId, { rate: newRate, starts_on: startsOn, preview: false });
      setResult(null);
      onSaved();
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

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Mudar a comissão"
      size="sm"
      footer={
        <>
          <Button outline onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={handleConfirm} loading={saving} disabled={!isValid || !change}>
            Mudar para {formatNumber(newRate)}%
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-sm text-muted">{affiliateName}</p>
          <p className="flex items-center gap-3 text-2xl font-bold tabular-nums">
            <span className="text-muted">{formatNumber(currentRate)}%</span>
            <FontAwesomeIcon icon={faArrowRight} className="text-base text-muted" />
            <span className="sr-only">para</span>
            <span className="text-main">{formatNumber(newRate)}%</span>
          </p>
        </div>

        <Input
          id="commission-starts-on"
          label="Vale para vendas feitas a partir de"
          type="date"
          min={minDate}
          max={maxDate}
          value={startsOn}
          onChange={(e) => setStartsOn(e.target.value)}
          disabled={saving}
          error={isValid ? undefined : `Escolha uma data entre ${formatDate(minDate)} e ${formatDate(maxDate)}.`}
        />

        {isValid && (
          <div aria-live="polite">
            {!current ? (
              <Skeleton width="100%" height="76px" />
            ) : current.error ? (
              <div className="callout callout--danger">
                <FontAwesomeIcon icon={faTriangleExclamation} />
                <span>{current.error}</span>
              </div>
            ) : change && change.sales > 0 && difference !== 0 ? (
              <div className="callout callout--warning">
                <FontAwesomeIcon icon={faTriangleExclamation} />
                <span>
                  <strong>
                    {change.sales === 1 ? "1 venda já feita muda" : `${formatNumber(change.sales)} vendas já feitas mudam`}
                  </strong>{" "}
                  de {formatCurrency(change.before)} para {formatCurrency(change.after)} de comissão.{" "}
                  {difference > 0
                    ? `Vocês passam a dever ${formatCurrency(difference)} a mais.`
                    : `São ${formatCurrency(-difference)} a menos. O que já foi sacado pode ser abatido do próximo saque.`}
                </span>
              </div>
            ) : (
              <div className="callout callout--info">
                <FontAwesomeIcon icon={faCircleInfo} />
                <span>
                  Nenhuma venda já feita muda de valor. As de antes de {dateLabel} ficam com a comissão que já tinham.
                </span>
              </div>
            )}
          </div>
        )}

        {replaced.length > 0 && (
          <p className="text-sm text-muted">
            Substitui {replaced.map((r) => `${formatNumber(r.rate)}% a partir de ${formatDate(r.starts_on)}`).join(", ")}.
          </p>
        )}
      </div>
    </Modal>
  );
}

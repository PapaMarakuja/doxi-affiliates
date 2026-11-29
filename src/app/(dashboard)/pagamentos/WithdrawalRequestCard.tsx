"use client";

import React, { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBolt, faClock, faCalendarWeek, faCoins, faHourglassHalf, faMoneyBillTransfer, faTicket } from "@fortawesome/free-solid-svg-icons";
import { Card } from "@/src/components/ui/Card";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { SegmentedControl } from "@/src/components/ui/SegmentedControl";
import { useToast } from "@/src/contexts/ToastContext";
import { useConfirmDialog } from "@/src/contexts/ConfirmDialogContext";
import { formatCurrency, formatDate, parseCurrencyInput } from "@/src/lib/utils";
import type { PayoutMethod, WithdrawalOverview } from "@/src/types";

const MIN_WITHDRAWAL = 10;
const COUPON_BONUS_RATE = 0.05;

interface WithdrawalRequestCardProps {
  overview: WithdrawalOverview;
  pixKey: string | null;
  defaultMethod: PayoutMethod | null;
  onRequested: () => void;
}

export function WithdrawalRequestCard({ overview, pixKey, defaultMethod, onRequested }: WithdrawalRequestCardProps) {
  const [method, setMethod] = useState<PayoutMethod>(defaultMethod ?? "pix");
  const [amountText, setAmountText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { addToast } = useToast();
  const confirm = useConfirmDialog();

  const available = Math.max(overview.available, 0);
  const amount = parseCurrencyInput(amountText);
  const couponValue = Math.round(amount * (1 + COUPON_BONUS_RATE) * 100) / 100;
  const blockedUntil = overview.nextAllowedAt;
  const missingPix = method === "pix" && !pixKey;

  let error: string | undefined;
  if (amountText && Number.isNaN(amount)) error = "Valor inválido.";
  else if (amountText && amount < MIN_WITHDRAWAL) error = `O mínimo é ${formatCurrency(MIN_WITHDRAWAL)}.`;
  else if (amountText && amount > available) error = `Você tem ${formatCurrency(available)} disponível.`;

  const canSubmit = !blockedUntil && !missingPix && !!amountText && !error && available >= MIN_WITHDRAWAL;

  async function handleSubmit() {
    if (!canSubmit) return;
    const destination = method === "pix"
      ? `via PIX para a chave ${pixKey}`
      : `em cupom de ${formatCurrency(couponValue)} (com 5% de bônus)`;
    const confirmed = await confirm({
      title: "Confirmar saque",
      message: `Solicitar ${formatCurrency(amount)} ${destination}? Depois deste saque, o próximo só poderá ser feito em 7 dias.`,
      confirmText: "Solicitar saque",
      type: "question",
    });
    if (!confirmed) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/withdrawals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, method }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Não foi possível solicitar o saque.");
      addToast({ message: "Saque solicitado! Prazo de até 2 dias úteis.", type: "success" });
      setAmountText("");
      onRequested();
    } catch (err) {
      addToast({ message: err instanceof Error ? err.message : "Erro de conexão.", type: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-col gap-5">
        <div>
          <h3 className="section-title">
            <FontAwesomeIcon icon={faMoneyBillTransfer} className="text-muted" /> Solicitar saque
          </h3>
          <p className="section-desc">Escolha a forma e o valor. Você pode sacar até {formatCurrency(available)}.</p>
        </div>

        {blockedUntil && (
          <div className="callout callout--warning">
            <FontAwesomeIcon icon={faCalendarWeek} />
            <p className="m-0 font-medium">
              Você já fez um saque esta semana. O próximo estará disponível em <strong>{formatDate(blockedUntil, true)}</strong>.
            </p>
          </div>
        )}

        <SegmentedControl<PayoutMethod>
          label="Forma de recebimento"
          value={method}
          onChange={setMethod}
          disabled={submitting}
          options={[
            { value: "pix", label: "PIX", icon: faBolt },
            { value: "cupom", label: "Cupom (+5%)", icon: faTicket },
          ]}
        />

        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-[200px] flex-1 [&_.input-field-container]:mb-0">
            <Input
              label="Valor do saque"
              inputMode="decimal"
              placeholder="0,00"
              icon={<span className="text-sm font-bold">R$</span>}
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              error={error}
              disabled={submitting || !!blockedUntil}
            />
          </div>
          <Button
            variant="info"
            outline
            className="w-auto px-5 sm:mt-7"
            disabled={submitting || !!blockedUntil || available < MIN_WITHDRAWAL}
            onClick={() => setAmountText(available.toFixed(2).replace(".", ","))}
          >
            Sacar tudo
          </Button>
        </div>

        {!error && amount > 0 && (
          <div className="soft-panel text-sm">
            {method === "cupom" ? (
              <>Você recebe um cupom de <strong className="text-success">{formatCurrency(couponValue)}</strong> para usar na loja (5% de bônus).</>
            ) : pixKey ? (
              <>Você recebe <strong className="text-success">{formatCurrency(amount)}</strong> na chave PIX <strong>{pixKey}</strong>.</>
            ) : null}
          </div>
        )}

        {missingPix && (
          <div className="callout callout--danger">
            <FontAwesomeIcon icon={faBolt} />
            <p className="m-0 font-medium">Cadastre uma chave PIX no seu perfil (clique no seu nome, no topo da tela) ou escolha Cupom.</p>
          </div>
        )}

        <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm text-muted">
          <li><FontAwesomeIcon icon={faClock} className="mr-2 text-info" />Prazo de até <strong className="text-main">2 dias úteis</strong> para o pagamento ou a entrega do cupom.</li>
          <li><FontAwesomeIcon icon={faCalendarWeek} className="mr-2 text-info" /><strong className="text-main">1 saque por semana</strong> (7 dias após o último saque).</li>
          <li><FontAwesomeIcon icon={faCoins} className="mr-2 text-info" />Valor mínimo de <strong className="text-main">{formatCurrency(MIN_WITHDRAWAL)}</strong>.</li>
          <li><FontAwesomeIcon icon={faHourglassHalf} className="mr-2 text-info" />Cada comissão fica disponível <strong className="text-main">7 dias após a compra</strong> (prazo de garantia).</li>
        </ul>

        <Button onClick={handleSubmit} loading={submitting} disabled={!canSubmit} className="sm:w-auto sm:self-end sm:px-8">
          Solicitar saque
        </Button>
      </div>
    </Card>
  );
}

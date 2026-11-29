"use client";

import React, { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faCopy, faFileArrowUp, faTicket, faXmark } from "@fortawesome/free-solid-svg-icons";
import { Modal } from "@/src/components/ui/Modal";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Textarea } from "@/src/components/ui/Textarea";
import { SegmentedControl } from "@/src/components/ui/SegmentedControl";
import { useToast } from "@/src/contexts/ToastContext";
import { compressImage, copyToClipboard, formatCurrency, formatDate } from "@/src/lib/utils";
import type { AdminWithdrawal } from "@/src/app/api/admin/withdrawals/route";

type Decision = "paid" | "rejected";
const MAX_RECEIPT_BYTES = 1024 * 1024;

interface ResolveWithdrawalModalProps {
  withdrawal: AdminWithdrawal | null;
  onClose: () => void;
  onResolved: () => void;
}

export function ResolveWithdrawalModal({ withdrawal, onClose, onResolved }: ResolveWithdrawalModalProps) {
  const [decision, setDecision] = useState<Decision>("paid");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [preparingReceipt, setPreparingReceipt] = useState(false);
  const [e2eId, setE2eId] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const { addToast } = useToast();

  const isPix = withdrawal?.method === "pix";

  function handleClose() {
    setDecision("paid");
    setReceipt(null);
    setE2eId("");
    setCouponCode("");
    setReason("");
    onClose();
  }

  async function handleReceiptChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPreparingReceipt(true);
    try {
      const compressed = await compressImage(file);
      if (compressed.size > MAX_RECEIPT_BYTES) {
        addToast({ message: "Arquivo maior que 1 MB mesmo após compressão. Envie um print ou PDF menor.", type: "error" });
        setReceipt(null);
        return;
      }
      setReceipt(compressed);
    } catch {
      addToast({ message: "Não foi possível ler o arquivo.", type: "error" });
    } finally {
      setPreparingReceipt(false);
    }
  }

  const canSubmit =
    decision === "rejected"
      ? reason.trim().length > 0
      : isPix
        ? !!receipt
        : couponCode.trim().length > 0;

  async function handleSubmit() {
    if (!withdrawal || !canSubmit) return;
    const form = new FormData();
    form.append("status", decision);
    if (decision === "rejected") form.append("rejection_reason", reason);
    if (decision === "paid" && isPix && receipt) {
      form.append("receipt", receipt);
      form.append("pix_e2e_id", e2eId);
    }
    if (decision === "paid" && !isPix) form.append("coupon_code", couponCode.toUpperCase());

    setSaving(true);
    try {
      const res = await fetch(`/api/admin/withdrawals/${withdrawal.id}/resolve`, { method: "POST", body: form });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Não foi possível concluir.");
      addToast({
        message: decision === "rejected" ? "Saque recusado." : isPix ? "PIX registrado como pago." : "Cupom entregue.",
        type: "success",
      });
      onResolved();
      handleClose();
    } catch (err) {
      addToast({ message: err instanceof Error ? err.message : "Erro de conexão.", type: "error" });
    } finally {
      setSaving(false);
    }
  }

  const footer = (
    <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <Button variant="transparent" className="sm:w-auto sm:px-6" onClick={handleClose} disabled={saving}>
        Voltar
      </Button>
      <Button
        variant={decision === "rejected" ? "danger" : "success"}
        className="sm:w-auto sm:px-6"
        onClick={handleSubmit}
        loading={saving}
        disabled={!canSubmit || preparingReceipt}
      >
        <FontAwesomeIcon icon={decision === "rejected" ? faXmark : faCheck} />
        {decision === "rejected" ? "Recusar saque" : isPix ? "Marcar como pago" : "Entregar cupom"}
      </Button>
    </div>
  );

  return (
    <Modal isOpen={!!withdrawal} onClose={handleClose} title="Resolver saque" size="md" footer={footer}>
      {withdrawal && (
        <div className="flex flex-col gap-5">
          <div className="soft-panel grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="metric-label m-0">Afiliado</p>
              <p className="m-0 font-semibold text-main">{withdrawal.affiliates?.name ?? "-"}</p>
            </div>
            <div>
              <p className="metric-label m-0">Prazo</p>
              <p className="m-0 font-semibold text-main">{formatDate(withdrawal.due_date)}</p>
            </div>
            <div>
              <p className="metric-label m-0">{isPix ? "Valor do PIX" : "Valor do cupom"}</p>
              <p className="m-0 text-lg font-bold text-success">{formatCurrency(withdrawal.payout_amount)}</p>
              {!isPix && <p className="m-0 text-xs text-muted">{formatCurrency(withdrawal.amount)} + 5% de bônus</p>}
            </div>
            <div>
              <p className="metric-label m-0">Solicitado em</p>
              <p className="m-0 font-semibold text-main">{formatDate(withdrawal.requested_at, true)}</p>
            </div>
          </div>

          <SegmentedControl<Decision>
            value={decision}
            onChange={setDecision}
            disabled={saving}
            options={[
              { value: "paid", label: isPix ? "Pagar" : "Entregar cupom", icon: faCheck },
              { value: "rejected", label: "Recusar", icon: faXmark },
            ]}
          />

          {decision === "rejected" && (
            <Textarea
              label="Motivo da recusa (o afiliado verá)"
              placeholder="Ex.: chave PIX inválida, cadastre uma nova e solicite novamente."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
            />
          )}

          {decision === "paid" && isPix && (
            <>
              <div className="callout callout--info items-center">
                <div className="min-w-0 flex-1">
                  <p className="m-0 text-xs text-muted">Chave PIX (congelada no pedido)</p>
                  <p className="m-0 break-all font-bold text-info">{withdrawal.pix_key}</p>
                </div>
                <Button
                  variant="info"
                  size="sm"
                  className="w-auto"
                  onClick={() => copyToClipboard(withdrawal.pix_key ?? "", () => addToast({ message: "Chave PIX copiada!", type: "success" }))}
                >
                  <FontAwesomeIcon icon={faCopy} /> Copiar
                </Button>
              </div>

              <label className="soft-panel flex cursor-pointer items-center gap-3 text-sm">
                <FontAwesomeIcon icon={faFileArrowUp} className="text-lg text-info" />
                <span className="min-w-0 flex-1">
                  {preparingReceipt
                    ? "Comprimindo..."
                    : receipt
                      ? <><strong className="text-main">{receipt.name}</strong> <span className="text-muted">· {Math.ceil(receipt.size / 1024)} KB</span></>
                      : <>Anexar comprovante <span className="text-muted">(print ou PDF, até 1 MB, obrigatório)</span></>}
                </span>
                <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={handleReceiptChange} disabled={saving} />
              </label>

              <Input
                label="ID da transação PIX (E2E), opcional"
                placeholder="E12345678202612011234abcdef..."
                value={e2eId}
                onChange={(e) => setE2eId(e.target.value)}
              />
            </>
          )}

          {decision === "paid" && !isPix && (
            <>
              <div className="callout callout--warning">
                <FontAwesomeIcon icon={faTicket} />
                <div className="text-sm">
                  <p className="m-0 font-bold">Crie o cupom na Nuvemshop antes de entregar:</p>
                  <ul className="m-0 mt-1 pl-4">
                    <li>Valor fixo de <strong>{formatCurrency(withdrawal.payout_amount)}</strong></li>
                    <li>Uso único (1 uso no total)</li>
                    <li>Não acumulável com outros cupons</li>
                    <li>Sem vínculo com afiliado (não pode gerar comissão)</li>
                  </ul>
                </div>
              </div>
              <Input
                label="Código do cupom criado"
                placeholder="EX: SAQUE-PITAYA-1201"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              />
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

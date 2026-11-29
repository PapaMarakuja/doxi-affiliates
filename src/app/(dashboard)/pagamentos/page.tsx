"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMoneyBillTransfer, faHourglassHalf, faCircleCheck, faKey, faRotateLeft, faFileInvoice } from "@fortawesome/free-solid-svg-icons";
import { Card } from "@/src/components/ui/Card";
import { Table, Column } from "@/src/components/ui/Table";
import { Button } from "@/src/components/ui/Button";
import { Badge, BadgeTone } from "@/src/components/ui/Badge";
import { MetricCard } from "@/src/components/ui/MetricCard";
import { useToast } from "@/src/contexts/ToastContext";
import { useConfirmDialog } from "@/src/contexts/ConfirmDialogContext";
import { formatCurrency, formatDate } from "@/src/lib/utils";
import type { Withdrawal } from "@/src/types";
import type { WithdrawalsPageData } from "@/src/app/api/withdrawals/route";
import { WithdrawalRequestCard } from "./WithdrawalRequestCard";

type LegacyPayout = WithdrawalsPageData["legacyPayouts"][number];

const getWithdrawalBadge = (w: Withdrawal): { label: string; tone: BadgeTone } => {
  if (w.status === "paid") return { label: w.method === "cupom" ? "Cupom entregue" : "Pago", tone: "success" };
  if (w.status === "rejected") return { label: "Recusado", tone: "danger" };
  if (w.status === "cancelled") return { label: "Cancelado por você", tone: "neutral" };
  return { label: `Em andamento · até ${formatDate(w.due_date)}`, tone: "warning" };
};

const getLegacyBadge = (status: string | null): { label: string; tone: BadgeTone } => {
  if (status === "paid") return { label: "Pago", tone: "success" };
  if (status === "cancelled") return { label: "Cancelado", tone: "neutral" };
  return { label: "Pendente", tone: "warning" };
};

export default function PagamentosPage() {
  const [data, setData] = useState<WithdrawalsPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [legacyPage, setLegacyPage] = useState(1);
  const { addToast } = useToast();
  const confirm = useConfirmDialog();

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/withdrawals");
      const json = (await res.json()) as { data?: WithdrawalsPageData; error?: string };
      if (!res.ok || !json.data) throw new Error(json.error ?? "Erro ao carregar pagamentos.");
      setData(json.data);
    } catch (err) {
      addToast({ message: err instanceof Error ? err.message : "Erro ao carregar pagamentos.", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleCancel(w: Withdrawal) {
    const confirmed = await confirm({
      title: "Cancelar saque",
      message: `Cancelar o saque de ${formatCurrency(w.amount)}? O valor volta para o seu saldo.`,
      confirmText: "Cancelar saque",
      cancelText: "Voltar",
      type: "warning",
    });
    if (!confirmed) return;

    setCancellingId(w.id);
    try {
      const res = await fetch(`/api/withdrawals/${w.id}/cancel`, { method: "POST" });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Não foi possível cancelar.");
      addToast({ message: "Saque cancelado.", type: "success" });
      await fetchData();
    } catch (err) {
      addToast({ message: err instanceof Error ? err.message : "Erro de conexão.", type: "error" });
    } finally {
      setCancellingId(null);
    }
  }

  const overview = data?.overview;
  const nextRelease = overview?.releases[0];
  const receivedTotal =
    (data?.withdrawals ?? []).filter((w) => w.status === "paid").reduce((sum, w) => sum + w.amount, 0) +
    (data?.legacyPayouts ?? []).filter((p) => p.status === "paid").reduce((sum, p) => sum + p.amount, 0);

  const withdrawalColumns: Column<Withdrawal>[] = [
    { key: "requested_at", header: "Data", sortable: true, render: (w) => formatDate(w.requested_at) },
    {
      key: "amount",
      header: "Valor",
      sortable: true,
      render: (w) => (
        <span className="font-bold text-main">
          {formatCurrency(w.payout_amount)}
          {w.method === "cupom" && <span className="ml-1 text-xs font-normal text-muted">({formatCurrency(w.amount)} + 5%)</span>}
        </span>
      ),
    },
    { key: "method", header: "Forma", render: (w) => (w.method === "cupom" ? "Cupom" : "PIX") },
    {
      key: "status",
      header: "Status",
      sortable: true,
      render: (w) => {
        const badge = getWithdrawalBadge(w);
        return <Badge tone={badge.tone} dot>{badge.label}</Badge>;
      },
    },
    {
      key: "details",
      header: "Detalhes",
      wrap: true,
      render: (w) => {
        if (w.status === "requested") {
          return (
            <Button size="sm" variant="danger" outline className="w-auto" loading={cancellingId === w.id} onClick={() => handleCancel(w)}>
              Cancelar
            </Button>
          );
        }
        if (w.status === "rejected") return <span className="text-sm text-danger">{w.rejection_reason}</span>;
        if (w.status === "paid" && w.coupon_code) return <code className="font-bold text-success">{w.coupon_code}</code>;
        if (w.status === "paid" && w.receipt_path) {
          return (
            <a href={`/api/withdrawals/${w.id}/receipt`} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-info">
              <FontAwesomeIcon icon={faFileInvoice} className="mr-1" /> Ver comprovante
            </a>
          );
        }
        return <span className="text-muted">-</span>;
      },
    },
  ];

  const legacyColumns: Column<LegacyPayout>[] = [
    { key: "created_at", header: "Data", sortable: true, render: (p) => (p.created_at ? formatDate(p.created_at) : "-") },
    { key: "amount", header: "Valor", sortable: true, render: (p) => <span className="font-bold text-main">{formatCurrency(p.amount)}</span> },
    {
      key: "status",
      header: "Status",
      render: (p) => {
        const badge = getLegacyBadge(p.status);
        return <Badge tone={badge.tone} dot>{badge.label}</Badge>;
      },
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <div className="metric-grid">
        <MetricCard
          icon={faMoneyBillTransfer}
          tone="green"
          variant="highlight"
          label="Disponível para saque"
          loading={loading}
          valueClassName="text-success"
          value={formatCurrency(Math.max(overview?.available ?? 0, 0))}
        />
        <MetricCard
          icon={faHourglassHalf}
          tone="amber"
          label="A liberar"
          loading={loading}
          value={formatCurrency(overview?.toRelease ?? 0)}
          hint={nextRelease ? `${formatCurrency(nextRelease.commission)} libera em ${formatDate(nextRelease.releasesAt)}` : "Comissões liberam 7 dias após a compra"}
        />
        <MetricCard icon={faCircleCheck} tone="blue" label="Já recebido" loading={loading} value={formatCurrency(receivedTotal)} />
      </div>

      {overview && overview.reversals.length > 0 && (
        <div className="callout callout--warning">
          <FontAwesomeIcon icon={faRotateLeft} />
          <div className="text-sm">
            <p className="m-0 font-bold">Compras reembolsadas após um saque</p>
            <p className="m-0">
              A comissão destas compras já tinha sido sacada e foi abatida do seu saldo:{" "}
              {overview.reversals.map((r) => `#${r.orderId} (${formatCurrency(r.commission)})`).join(", ")}.
            </p>
          </div>
        </div>
      )}

      {data && overview && (
        <WithdrawalRequestCard overview={overview} pixKey={data.pixKey} defaultMethod={data.payoutMethod} onRequested={fetchData} />
      )}

      {overview && overview.releases.length > 0 && (
        <Card>
          <h3 className="section-title">
            <FontAwesomeIcon icon={faHourglassHalf} className="text-muted" /> Comissões a liberar
          </h3>
          <p className="section-desc mb-4">Cada comissão fica disponível para saque 7 dias após a compra.</p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {overview.releases.map((r) => (
              <li key={r.orderId} className="soft-panel flex items-center justify-between gap-3 text-sm">
                <span className="text-muted">Pedido #{r.orderId}</span>
                <span>
                  <strong className="text-main">{formatCurrency(r.commission)}</strong>
                  <span className="text-muted"> · libera em {formatDate(r.releasesAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <h3 className="section-title mb-5">Meus saques</h3>
        <Table data={data?.withdrawals ?? []} columns={withdrawalColumns} loading={loading} page={page} limit={10} onPageChange={setPage} />
      </Card>

      <Card>
        <h3 className="section-title">
          <FontAwesomeIcon icon={faKey} className="text-muted" /> Chave PIX
        </h3>
        <p className="section-desc">
          {data?.pixKey ? <>Saques via PIX vão para <strong className="text-main">{data.pixKey}</strong>.</> : "Nenhuma chave PIX cadastrada."}{" "}
          Para alterar, clique no seu nome no topo da tela. Por segurança, saques via PIX ficam bloqueados por 24h após trocar a chave.
        </p>
      </Card>

      {data && data.legacyPayouts.length > 0 && (
        <Card>
          <h3 className="section-title">Histórico anterior</h3>
          <p className="section-desc mb-5">Pagamentos feitos antes do novo sistema de saques.</p>
          <Table data={data.legacyPayouts} columns={legacyColumns} loading={loading} page={legacyPage} limit={10} onPageChange={setLegacyPage} />
        </Card>
      )}
    </div>
  );
}

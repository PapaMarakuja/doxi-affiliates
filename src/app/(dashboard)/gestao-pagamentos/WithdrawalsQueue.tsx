"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faClock, faTriangleExclamation, faSearch, faFileInvoice, faBolt, faTicket } from "@fortawesome/free-solid-svg-icons";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { Button } from "@/src/components/ui/Button";
import { Table, Column } from "@/src/components/ui/Table";
import { Badge, BadgeTone } from "@/src/components/ui/Badge";
import { MetricCard } from "@/src/components/ui/MetricCard";
import { SegmentedControl, SegmentedOption } from "@/src/components/ui/SegmentedControl";
import { useToast } from "@/src/contexts/ToastContext";
import { formatCurrency, formatDate } from "@/src/lib/utils";
import type { WithdrawalStatus } from "@/src/types";
import type { AdminWithdrawal } from "@/src/app/api/admin/withdrawals/route";
import { ResolveWithdrawalModal } from "./ResolveWithdrawalModal";

type StatusFilter = WithdrawalStatus | "all";

const FILTER_OPTIONS: SegmentedOption<StatusFilter>[] = [
  { value: "requested", label: "Pendentes" },
  { value: "paid", label: "Concluídos" },
  { value: "rejected", label: "Recusados" },
  { value: "all", label: "Todos" },
];

const STATUS_BADGE: Record<WithdrawalStatus, { label: string; tone: BadgeTone }> = {
  requested: { label: "Pendente", tone: "warning" },
  paid: { label: "Concluído", tone: "success" },
  rejected: { label: "Recusado", tone: "danger" },
  cancelled: { label: "Cancelado pelo afiliado", tone: "neutral" },
};

// Data local (YYYY-MM-DD) para comparar com due_date.
const todayLocal = () => new Date().toLocaleDateString("sv-SE");

export function WithdrawalsQueue() {
  const [filter, setFilter] = useState<StatusFilter>("requested");
  const [items, setItems] = useState<AdminWithdrawal[]>([]);
  const [pending, setPending] = useState<AdminWithdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [resolving, setResolving] = useState<AdminWithdrawal | null>(null);
  const { addToast } = useToast();

  const fetchList = useCallback(async (status: StatusFilter) => {
    const res = await fetch(`/api/admin/withdrawals${status === "all" ? "" : `?status=${status}`}`);
    const json = (await res.json()) as { data?: AdminWithdrawal[]; error?: string };
    if (!res.ok || !json.data) throw new Error(json.error ?? "Erro ao carregar saques.");
    return json.data;
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [list, pendingList] = await Promise.all([
        fetchList(filter),
        filter === "requested" ? null : fetchList("requested"),
      ]);
      setItems(list);
      setPending(pendingList ?? list);
    } catch (err) {
      addToast({ message: err instanceof Error ? err.message : "Erro ao carregar saques.", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [filter, fetchList, addToast]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const today = todayLocal();
  const overdue = pending.filter((w) => w.due_date < today);
  const pendingTotal = pending.reduce((sum, w) => sum + w.payout_amount, 0);
  const filtered = items.filter((w) => (w.affiliates?.name ?? "").toLowerCase().includes(search.toLowerCase()));

  const columns: Column<AdminWithdrawal>[] = [
    {
      key: "affiliate",
      header: "Afiliado",
      render: (w) => <span className="font-semibold text-main">{w.affiliates?.name ?? "-"}</span>,
    },
    {
      key: "payout_amount",
      header: "Valor",
      sortable: true,
      render: (w) => (
        <div>
          <div className="font-bold text-main">{formatCurrency(w.payout_amount)}</div>
          {w.method === "cupom" && <div className="text-xs text-muted">{formatCurrency(w.amount)} + 5%</div>}
        </div>
      ),
    },
    {
      key: "method",
      header: "Forma",
      render: (w) => (
        <Badge tone={w.method === "cupom" ? "brand" : "info"}>
          <FontAwesomeIcon icon={w.method === "cupom" ? faTicket : faBolt} className="text-[10px]" />
          {w.method === "cupom" ? "Cupom" : "PIX"}
        </Badge>
      ),
    },
    {
      key: "requested_at",
      header: "Solicitado em",
      sortable: true,
      render: (w) => <span className="text-[13px] text-muted">{formatDate(w.requested_at, true)}</span>,
    },
    {
      key: "due_date",
      header: "Prazo",
      sortable: true,
      render: (w) => {
        if (w.status !== "requested") return <span className="text-[13px] text-muted">{formatDate(w.due_date)}</span>;
        if (w.due_date < today) return <Badge tone="danger" dot>Atrasado · {formatDate(w.due_date)}</Badge>;
        if (w.due_date === today) return <Badge tone="warning" dot>Vence hoje</Badge>;
        return <span className="text-[13px] text-main">{formatDate(w.due_date)}</span>;
      },
    },
    {
      key: "status",
      header: "Status",
      render: (w) => <Badge tone={STATUS_BADGE[w.status].tone}>{STATUS_BADGE[w.status].label}</Badge>,
    },
    {
      key: "actions",
      header: "Ações",
      wrap: true,
      render: (w) => {
        if (w.status === "requested") {
          return (
            <Button size="sm" className="w-auto px-4" onClick={() => setResolving(w)}>
              Resolver
            </Button>
          );
        }
        if (w.status === "paid" && w.coupon_code) return <code className="font-bold text-success">{w.coupon_code}</code>;
        if (w.status === "paid" && w.receipt_path) {
          return (
            <a href={`/api/withdrawals/${w.id}/receipt`} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-info">
              <FontAwesomeIcon icon={faFileInvoice} className="mr-1" /> Comprovante
            </a>
          );
        }
        if (w.status === "rejected") return <span className="text-sm text-muted">{w.rejection_reason}</span>;
        return <span className="text-muted">-</span>;
      },
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <div className="metric-grid">
        <MetricCard icon={faClock} tone="amber" label="Saques pendentes" loading={loading} value={pending.length} hint={formatCurrency(pendingTotal)} />
        <MetricCard
          icon={faTriangleExclamation}
          tone="red"
          label="Atrasados"
          loading={loading}
          valueClassName={overdue.length ? "text-danger" : undefined}
          value={overdue.length}
          hint="Prazo de 2 dias úteis vencido"
        />
      </div>

      <Card className="p-5">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-[240px] flex-1 [&_.input-field-container]:mb-0">
            <Input label="Afiliado" placeholder="Nome do afiliado" value={search} onChange={(e) => setSearch(e.target.value)} icon={<FontAwesomeIcon icon={faSearch} />} />
          </div>
          <div className="w-full sm:w-[420px] [&_.input-field-container]:mb-0">
            <SegmentedControl<StatusFilter> label="Filtrar" options={FILTER_OPTIONS} value={filter} onChange={setFilter} />
          </div>
        </div>
        <Table data={filtered} columns={columns} loading={loading} />
      </Card>

      <ResolveWithdrawalModal withdrawal={resolving} onClose={() => setResolving(null)} onResolved={refresh} />
    </div>
  );
}

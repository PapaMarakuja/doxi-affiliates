"use client";

import React, { useEffect, useState } from "react";
import { faCircleCheck, faHourglassHalf, faTrophy } from "@fortawesome/free-solid-svg-icons";
import { Card } from "@/src/components/ui/Card";
import { MetricCard } from "@/src/components/ui/MetricCard";
import { Table, type Column } from "@/src/components/ui/Table";
import { useToast } from "@/src/contexts/ToastContext";
import type { AffiliateBalance } from "@/src/lib/affiliateBalance";
import { formatCurrency } from "@/src/lib/utils";

/** Valor com uma linha pequena por detalhe. */
function Amount({ value, details = [], className = "text-main" }: { value: number; details?: (string | false)[]; className?: string }) {
  return (
    <div className="tabular-nums">
      <div className={`font-bold ${className}`}>{formatCurrency(value)}</div>
      {details.filter(Boolean).map((detail) => (
        <div key={String(detail)} className="text-xs text-muted">{detail}</div>
      ))}
    </div>
  );
}

const COLUMNS: Column<AffiliateBalance>[] = [
  { key: "name", header: "Afiliado", sortable: true, render: (a) => <span className="font-semibold text-main">{a.name}</span> },
  { key: "commission", header: "Comissões", sortable: true, render: (a) => <Amount value={a.commission} /> },
  {
    key: "bonus",
    header: "Conquistas",
    sortable: true,
    render: (a) => <Amount value={a.bonus} className={a.bonus > 0 ? "text-main" : "text-muted"} details={[a.rewardCoupons > 0 && `+ ${formatCurrency(a.rewardCoupons)} em cupom`]} />,
  },
  {
    key: "paid",
    header: "Já sacado",
    sortable: true,
    render: (a) => <Amount value={a.paid} className={a.paid > 0 ? "text-success" : "text-muted"} details={[a.overpaid > 0 && `${formatCurrency(a.overpaid)} a mais que o ganho`]} />,
  },
  {
    key: "pending",
    header: "Pendente",
    sortable: true,
    render: (a) => (
      <Amount
        value={a.pending}
        className={a.pending > 0 ? "text-warning" : "text-muted"}
        details={[
          a.available > 0 && `${formatCurrency(a.available)} pode sacar`,
          a.requested > 0 && `${formatCurrency(a.requested)} já pediu`,
          a.toRelease > 0 && `${formatCurrency(a.toRelease)} a liberar`,
        ]}
      />
    ),
  },
];

export function AffiliateBalances() {
  const [balances, setBalances] = useState<AffiliateBalance[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { addToast } = useToast();

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/admin/affiliate-balances");
        const json = (await res.json()) as { data?: AffiliateBalance[]; error?: string };
        if (!res.ok || !json.data) throw new Error(json.error ?? "Erro ao carregar os saldos.");
        setBalances(json.data);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Erro ao carregar os saldos.";
        setError(message);
        addToast({ message, type: "error" });
      }
    };
    load();
  }, [addToast]);

  const loading = !balances && !error;
  const total = (key: "pending" | "paid" | "bonus") =>
    balances ? formatCurrency(balances.reduce((sum, a) => sum + a[key], 0)) : "—";

  return (
    <div className="flex flex-col gap-8">
      <div className="metric-grid metric-grid--3">
        <MetricCard icon={faHourglassHalf} tone="amber" label="Pendente" loading={loading} value={total("pending")} hint="O que ainda falta pagar" />
        <MetricCard icon={faCircleCheck} tone="green" label="Já sacado" loading={loading} value={total("paid")} hint="Saques pagos e pagamentos antigos" />
        <MetricCard icon={faTrophy} tone="pink" label="Bônus de conquistas" loading={loading} value={total("bonus")} hint="Só conta o que a pessoa resgatou" />
      </div>

      <Card className="p-5">
        <Table data={balances ?? []} columns={COLUMNS} loading={loading} limit={20} emptyMessage={error ?? "Nenhum afiliado cadastrado."} />
      </Card>
    </div>
  );
}

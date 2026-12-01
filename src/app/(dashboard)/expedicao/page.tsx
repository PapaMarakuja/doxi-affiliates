"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBoxOpen,
  faBoxesPacking,
  faChevronRight,
  faRotateRight,
  faSearch,
  faShirt,
  faTruckFast,
} from "@fortawesome/free-solid-svg-icons";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { Badge } from "@/src/components/ui/Badge";
import { Button } from "@/src/components/ui/Button";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { MetricCard } from "@/src/components/ui/MetricCard";
import { SegmentedControl, SegmentedOption } from "@/src/components/ui/SegmentedControl";
import { SizeChart, type SizeChartSeries } from "@/src/components/dashboard/SizeChart";
import { useToast } from "@/src/contexts/ToastContext";
import { formatNumber, getErrorMessage, toSizePoints } from "@/src/lib/utils";
import type { ShippingOverview, ShippingProductSummary } from "@/src/types/shipping";

type StatusFilter = "all" | "unpacked" | "unfulfilled";

const STATUS_OPTIONS: SegmentedOption<StatusFilter>[] = [
  { value: "all", label: "Todos" },
  { value: "unpacked", label: "Por embalar" },
  { value: "unfulfilled", label: "Por enviar" },
];

const ALL_SERIES: SizeChartSeries[] = [
  { key: "unpacked", label: "Por embalar", color: "var(--warning)" },
  { key: "unfulfilled", label: "Por enviar", color: "var(--info)" },
];

/** Peças do produto (ou tamanho) conforme o filtro de status. */
const countFor = (item: { unpacked: number; unfulfilled: number }, filter: StatusFilter) =>
  filter === "all" ? item.unpacked + item.unfulfilled : item[filter];

function SizeBadges({
  sizes,
  statusFilter,
  className,
}: {
  sizes: ShippingProductSummary["sizes"];
  statusFilter: StatusFilter;
  className: string;
}) {
  return (
    <div className={`mt-1.5 flex-wrap gap-1.5 ${className}`}>
      {sizes.map((s) => (
        <Badge key={s.size} tone="brand" className="max-w-full text-[11px]">
          <span className="min-w-0 truncate">{s.size}</span>
          <span className="shrink-0">· {countFor(s, statusFilter)}</span>
        </Badge>
      ))}
    </div>
  );
}

export default function ExpedicaoPage() {
  const [data, setData] = useState<ShippingOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const { addToast } = useToast();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/expedicao");
      const result = await res.json();
      if (!res.ok) throw new Error(result?.error);
      setData(result.data);
    } catch (err) {
      addToast({ message: getErrorMessage(err, "Erro ao carregar pedidos"), type: "error" });
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const products = useMemo<ShippingProductSummary[]>(() => {
    const term = search.trim().toLowerCase();
    return (data?.products ?? [])
      .filter((p) => countFor(p, statusFilter) > 0 && (!term || p.name.toLowerCase().includes(term)))
      .sort((a, b) => countFor(b, statusFilter) - countFor(a, statusFilter));
  }, [data, search, statusFilter]);

  const series = statusFilter === "all" ? ALL_SERIES : ALL_SERIES.filter((s) => s.key === statusFilter);

  const toggleExpand = (productId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="page-title">Expedição</h2>
          <p className="page-subtitle">
            Peças dos pedidos pagos da Nuvemshop que ainda estão por embalar ou por enviar, por produto e tamanho.
          </p>
        </div>
        <Button variant="transparent" outline size="sm" className="w-auto" onClick={fetchData} loading={loading}>
          <FontAwesomeIcon icon={faRotateRight} />
          Atualizar
        </Button>
      </div>

      <div className="metric-grid">
        <MetricCard
          icon={faBoxesPacking}
          tone="amber"
          label="Pedidos por embalar"
          loading={loading}
          value={formatNumber(data?.orders.unpacked ?? 0)}
        />
        <MetricCard
          icon={faTruckFast}
          tone="blue"
          label="Pedidos por enviar"
          loading={loading}
          value={formatNumber(data?.orders.unfulfilled ?? 0)}
        />
        <MetricCard
          icon={faShirt}
          tone="pink"
          label="Peças no total"
          loading={loading}
          value={formatNumber(data?.pieces ?? 0)}
        />
      </div>

      <Card className="p-3 sm:p-5">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-[200px] flex-[2] [&_.input-field-container]:mb-0">
            <Input
              label="Produto"
              placeholder="Nome do produto"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              icon={<FontAwesomeIcon icon={faSearch} />}
            />
          </div>
          <div className="w-full sm:w-[360px] [&_.input-field-container]:mb-0">
            <SegmentedControl<StatusFilter>
              label="Status"
              options={STATUS_OPTIONS}
              value={statusFilter}
              onChange={setStatusFilter}
            />
          </div>
        </div>

        {loading && !data ? (
          <div className="flex flex-col gap-2">
            <Skeleton height="76px" />
            <Skeleton height="76px" />
            <Skeleton height="76px" />
          </div>
        ) : products.length === 0 ? (
          <div className="empty-dashed empty-state">
            <FontAwesomeIcon icon={faBoxOpen} />
            <p>Nenhum pedido pendente para este filtro.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {products.map((product) => {
              const expanded = expandedIds.has(product.product_id);
              const sizes = product.sizes.filter((s) => countFor(s, statusFilter) > 0);
              const points = toSizePoints(
                product.sizes.map((s) => ({ size: s.size, counts: { unpacked: s.unpacked, unfulfilled: s.unfulfilled } })),
                series.map((s) => s.key),
                product.grade,
              );

              return (
                <div key={product.product_id} className="expand-row">
                  <button
                    type="button"
                    className="expand-row-header flex-wrap sm:flex-nowrap"
                    onClick={() => toggleExpand(product.product_id)}
                    aria-expanded={expanded}
                  >
                    <FontAwesomeIcon icon={faChevronRight} className="expand-row-chevron w-3 shrink-0 text-xs text-muted" />
                    {product.image_url ? (
                      <Image
                        src={product.image_url}
                        alt=""
                        width={64}
                        height={64}
                        unoptimized
                        className="size-12 shrink-0 rounded-lg border border-line object-cover sm:size-16"
                      />
                    ) : (
                      <div className="icon-tile size-12 shrink-0 rounded-lg sm:size-16">
                        <FontAwesomeIcon icon={faShirt} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-bold text-main sm:truncate">{product.name}</p>
                      <p className="text-[11px] text-muted">
                        {formatNumber(product.orders)} {product.orders === 1 ? "pedido" : "pedidos"}
                      </p>
                      <SizeBadges className="hidden sm:flex" sizes={sizes} statusFilter={statusFilter} />
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[11px] text-muted">Peças</p>
                      <p className="text-xl font-extrabold text-brand">{formatNumber(countFor(product, statusFilter))}</p>
                    </div>
                    <SizeBadges className="basis-full sm:hidden" sizes={sizes} statusFilter={statusFilter} />
                  </button>

                  <div className="expand-row-collapse" data-open={expanded} inert={!expanded}>
                    <div>
                      <div className="expand-row-body px-3 pt-3 sm:px-4">
                        {expanded && <SizeChart points={points} series={series} />}
                        <div className="mini-table-wrap mt-3">
                          <table className="mini-table">
                            <thead>
                              <tr>
                                <th>Variante</th>
                                <th className="num w-px whitespace-nowrap">
                                  <span className="sm:hidden">Embalar</span>
                                  <span className="hidden sm:inline">Por embalar</span>
                                </th>
                                <th className="num w-px whitespace-nowrap">
                                  <span className="sm:hidden">Enviar</span>
                                  <span className="hidden sm:inline">Por enviar</span>
                                </th>
                                <th className="num w-px whitespace-nowrap">Total</th>
                              </tr>
                            </thead>
                            <tbody>
                              {points
                                .filter((p) => product.sizes.some((s) => s.size === p.size))
                                .map((p) => {
                                  const row = product.sizes.find((s) => s.size === p.size);
                                  if (!row) return null;
                                  return (
                                    <tr key={row.size}>
                                      <td className="font-semibold">{row.size}</td>
                                      <td className="num font-bold text-warning">{row.unpacked}</td>
                                      <td className="num font-bold text-info">{row.unfulfilled}</td>
                                      <td className="num font-bold">{row.unpacked + row.unfulfilled}</td>
                                    </tr>
                                  );
                                })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

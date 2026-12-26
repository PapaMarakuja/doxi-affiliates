"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Badge } from "@/src/components/ui/Badge";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { Button } from "@/src/components/ui/Button";
import { ActionButton, RowActions } from "@/src/components/ui/ActionButton";
import { Table, Column } from "@/src/components/ui/Table";
import type { AffiliateWithCoupons } from "@/src/types";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPen, faPlus, faSearch, faKey, faTrash, faTag } from "@fortawesome/free-solid-svg-icons";
import { useNavigation } from "@/src/contexts/NavigationContext";
import { useToast } from "@/src/contexts/ToastContext";
import { useConfirmDialog } from "@/src/contexts/ConfirmDialogContext";

export default function AfiliadosPage() {
  const { navigate } = useNavigation();
  const [data, setData] = useState<AffiliateWithCoupons[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingDelete, setLoadingDelete] = useState(false);

  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [filters, setFilters] = useState({ name: "", pix: "" });
  const [appliedFilters, setAppliedFilters] = useState({ name: "", pix: "" });
  const [orderBy, setOrderBy] = useState("created_at");
  const [orderDesc, setOrderDesc] = useState(false);

  const { addToast } = useToast();
  const confirm = useConfirmDialog();

  const fetchData = useCallback(async () => {
    setLoadingList(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        name: appliedFilters.name,
        pix: appliedFilters.pix,
        orderBy,
        orderDesc: orderDesc.toString(),
      });

      const res = await fetch(`/api/affiliates?${params.toString()}`);
      if (!res.ok) throw new Error("Erro ao buscar afiliados");
      const result = await res.json();

      setData(result.data || []);
      setTotalCount(result.count || 0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingList(false);
    }
  }, [page, limit, appliedFilters, orderBy, orderDesc]);

  const handleSearch = () => {
    setPage(1);
    setAppliedFilters({ name: filters.name.trim(), pix: filters.pix.trim() });
  };

  const handleClearSearch = () => {
    setFilters({ name: "", pix: "" });
    setAppliedFilters({ name: "", pix: "" });
    setPage(1);
  };

  const hasAppliedFilters = !!(appliedFilters.name || appliedFilters.pix);

  const handleSortChange = (newOrderBy: string, newOrderDesc: boolean) => {
    setOrderBy(newOrderBy);
    setOrderDesc(newOrderDesc);
  };

  const handleDelete = async (affiliate: AffiliateWithCoupons) => {
    const confirmed = await confirm({
      title: "Excluir Afiliado",
      message: `Tem certeza que deseja excluir o afiliado "${affiliate.name}"? Esta ação não pode ser desfeita.`,
      confirmText: "Excluir",
      cancelText: "Cancelar",
      type: "danger",
    });

    if (!confirmed) return;

    setLoadingDelete(true);
    try {
      const res = await fetch(`/api/affiliates/${affiliate.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const result = await res.json();
        throw new Error(result.error || "Erro ao excluir afiliado");
      }

      addToast({ message: "Afiliado excluído com sucesso!", type: "success" });
      fetchData();
    } catch (err) {
      console.error(err);
      addToast({
        message: err instanceof Error ? err.message : "Erro ao excluir afiliado",
        type: "error",
      });
    } finally {
      setLoadingDelete(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const columns: Column<AffiliateWithCoupons>[] = [
    {
      key: "name",
      header: "Nome / Chave PIX",
      sortable: true,
      render: (item) => (
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-main">{item.name}</span>
            {!item.profile_id && <Badge tone="warning">Sem acesso</Badge>}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            PIX: {item.pix_key || "Não cadastrada"}
          </div>
        </div>
      )
    },
    {
      key: "coupons",
      header: "Cupom",
      sortable: false,
      render: (item) => {
        const firstCoupon = item.coupons?.[0];
        if (!firstCoupon) return <span className="text-muted">—</span>;
        return (
          <div
            onClick={(e) => {
              e.stopPropagation();
              navigator.clipboard.writeText(firstCoupon.code);
              addToast({ message: `Cupom "${firstCoupon.code}" copiado!`, type: "success" });
            }}
            title="Clique para copiar"
            className="coupon-chip"
          >
            <FontAwesomeIcon icon={faTag} />
            <span className="coupon-chip-code">{firstCoupon.code}</span>
            {firstCoupon.discount_percentage !== null && <span className="coupon-chip-badge">{firstCoupon.discount_percentage}%</span>}
          </div>
        );
      }
    },
    {
      key: "commission_rate", header: "Comissão", sortable: true,
      render: (item) => (item.commission_rate !== null && item.commission_rate !== undefined) ? item.commission_rate.toFixed(2) + " %" : "—"
    },
    {
      key: "created_at",
      header: "Data de Cadastro",
      sortable: true,
      render: (item) => new Date(item.created_at).toLocaleDateString("pt-BR")
    },
    {
      key: "actions",
      header: "Ações",
      sortable: false,
      style: { width: "1%" },
      render: (item) => (
        <RowActions>
          <ActionButton icon={faPen} tone="info" label="Editar afiliado" onClick={() => navigate(`/afiliados/${item.id}`)} />
          <ActionButton icon={faTrash} tone="danger" label="Excluir afiliado" onClick={() => handleDelete(item)} />
        </RowActions>
      )
    }
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="page-title">Gestão de Afiliados</h2>
          <p className="page-subtitle">Consulte, cadastre e gerencie a comissão, cupons e vínculos dos afiliados da plataforma.</p>
        </div>
        <Button
          className="w-auto gap-2 px-6"
          onClick={() => navigate("/afiliados/novo")}
        >
          <FontAwesomeIcon icon={faPlus} />
          Novo Afiliado
        </Button>
      </div>

      <Card className="p-6">
        <form
          className="mb-5 flex flex-wrap items-end gap-4 [&_.input-field-container]:mb-0"
          onSubmit={(e) => {
            e.preventDefault();
            handleSearch();
          }}
        >
          <div className="min-w-[200px] flex-1">
            <Input
              label="Nome do afiliado"
              placeholder="Ex.: Chanel"
              value={filters.name}
              onChange={(e) => setFilters((prev) => ({ ...prev, name: e.target.value }))}
              icon={<FontAwesomeIcon icon={faSearch} />}
            />
          </div>
          <div className="min-w-[200px] flex-1">
            <Input
              label="Chave PIX"
              placeholder="CPF, e-mail, telefone..."
              value={filters.pix}
              onChange={(e) => setFilters((prev) => ({ ...prev, pix: e.target.value }))}
              icon={<FontAwesomeIcon icon={faKey} />}
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" className="w-auto px-6">
              Buscar
            </Button>
            {hasAppliedFilters && (
              <Button type="button" variant="transparent" className="w-auto px-4 text-brand" onClick={handleClearSearch}>
                Limpar
              </Button>
            )}
          </div>
        </form>

        <Table
          data={data}
          columns={columns}
          totalCount={totalCount}
          page={page}
          limit={limit}
          onPageChange={setPage}
          orderBy={orderBy}
          orderDesc={orderDesc}
          onSortChange={handleSortChange}
          loading={loadingList || loadingDelete}
        />
      </Card>
    </div>
  );
}

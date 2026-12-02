"use client";

import React, { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBuilding,
  faClone,
  faFloppyDisk,
  faPercent,
  faPlus,
  faRotateLeft,
  faScroll,
  faShirt,
  faTags,
  faTrash,
  faTruckFast,
  faXmark,
  type IconDefinition,
} from "@fortawesome/free-solid-svg-icons";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { Button } from "@/src/components/ui/Button";
import { Checkbox } from "@/src/components/ui/Checkbox";
import { Select } from "@/src/components/ui/Select";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { useToast } from "@/src/contexts/ToastContext";
import { useConfirmDialog } from "@/src/contexts/ConfirmDialogContext";
import type { PricingPiece, PricingPieceWithFabrics, SavePricingPieceBody } from "@/src/types/pricing";
import {
  analyzePrice,
  averageFabricInputs,
  fabricCostPerPiece,
  getErrorMessage,
  formatCurrency,
  formatNumber,
  parseCurrencyInput,
  priceForMargin,
  roundUpTo90,
  type FabricOption,
  type PricingInputs,
} from "@/src/lib/utils";

type FabricKey = keyof FabricOption;
type SharedKey = Exclude<keyof PricingInputs, FabricKey>;
type Unit = "R$" | "%" | "un" | "m";

interface FieldDef {
  key: SharedKey;
  label: string;
  unit: Unit;
  placeholder?: string;
}

interface GroupDef {
  title: string;
  hint: string;
  icon: IconDefinition;
  fields: FieldDef[];
}

interface FabricDraft {
  id: string;
  name: string;
  values: Record<FabricKey, string>;
}

/** Uma peça da coleção em edição, com os tecidos testados (salva em pricing_pieces / pricing_fabrics). */
interface PieceDraft {
  id: string;
  name: string;
  collection: string;
  values: Record<SharedKey, string>;
  fabrics: FabricDraft[];
  margin: string;
  round90: boolean;
  testPrice: string;
}

const GROUPS: GroupDef[] = [
  {
    title: "Outros custos da peça",
    hint: "O que entra em cada peça além do tecido.",
    icon: faShirt,
    fields: [
      { key: "productCost", label: "Costura / confecção (por peça)", unit: "R$" },
      { key: "materialsCost", label: "Aviamentos, estampa, bordado", unit: "R$" },
      { key: "packagingCost", label: "Embalagem, tag e mimo", unit: "R$" },
      { key: "inboundFreight", label: "Frete de compra (por peça)", unit: "R$" },
      { key: "otherCost", label: "Outros custos", unit: "R$" },
      { key: "lossPct", label: "Perdas e defeitos", unit: "%", placeholder: "ex.: 3" },
    ],
  },
  {
    title: "Custos fixos do mês",
    hint: "Aluguel, salários, sistemas, contador... divididos pelas peças vendidas no mês.",
    icon: faBuilding,
    fields: [
      { key: "fixedMonthly", label: "Custos fixos mensais", unit: "R$" },
      { key: "unitsPerMonth", label: "Peças vendidas por mês", unit: "un" },
    ],
  },
  {
    title: "Por pedido",
    hint: "Custos de cada pedido, divididos pelas peças que vão nele.",
    icon: faTruckFast,
    fields: [
      { key: "shippingSubsidy", label: "Frete pago pela loja", unit: "R$" },
      { key: "orderFixedFee", label: "Taxa fixa por venda", unit: "R$" },
      { key: "itemsPerOrder", label: "Peças por pedido (média)", unit: "un" },
    ],
  },
  {
    title: "Taxas sobre a venda",
    hint: "Percentuais cobrados sobre o valor que o cliente paga.",
    icon: faPercent,
    fields: [
      { key: "taxPct", label: "Impostos (Simples)", unit: "%", placeholder: "ex.: 6" },
      { key: "paymentPct", label: "Taxa de pagamento", unit: "%", placeholder: "ex.: 4,99" },
      { key: "installmentPct", label: "Juros de parcelamento", unit: "%" },
      { key: "platformPct", label: "Taxa da plataforma", unit: "%" },
      { key: "marketingPct", label: "Marketing e anúncios", unit: "%" },
      { key: "returnsPct", label: "Devoluções e trocas", unit: "%" },
    ],
  },
  {
    title: "Descontos e afiliados",
    hint: "Quanto do preço vira desconto e comissão, na média das vendas.",
    icon: faTags,
    fields: [
      { key: "promoPct", label: "Desconto promocional médio", unit: "%" },
      { key: "affiliateSharePct", label: "Vendas com cupom de afiliado", unit: "%" },
      { key: "couponPct", label: "Desconto do cupom", unit: "%" },
      { key: "commissionPct", label: "Comissão do afiliado", unit: "%" },
    ],
  },
];

const SHARED_DEFAULTS: Record<SharedKey, string> = {
  productCost: "",
  materialsCost: "",
  packagingCost: "",
  inboundFreight: "",
  otherCost: "",
  lossPct: "",
  fixedMonthly: "",
  unitsPerMonth: "",
  shippingSubsidy: "",
  orderFixedFee: "",
  itemsPerOrder: "1",
  taxPct: "",
  paymentPct: "",
  installmentPct: "",
  platformPct: "",
  marketingPct: "",
  returnsPct: "",
  promoPct: "",
  affiliateSharePct: "",
  couponPct: "5",
  commissionPct: "5",
};

const PIECE_COST_DEFAULTS = Object.fromEntries(
  GROUPS[0].fields.map((f) => [f.key, SHARED_DEFAULTS[f.key]]),
) as Partial<Record<SharedKey, string>>;

const COLUMN: Record<SharedKey, keyof PricingPiece> = {
  productCost: "product_cost",
  materialsCost: "materials_cost",
  packagingCost: "packaging_cost",
  inboundFreight: "inbound_freight",
  otherCost: "other_cost",
  lossPct: "loss_pct",
  fixedMonthly: "fixed_monthly",
  unitsPerMonth: "units_per_month",
  shippingSubsidy: "shipping_subsidy",
  orderFixedFee: "order_fixed_fee",
  itemsPerOrder: "items_per_order",
  taxPct: "tax_pct",
  paymentPct: "payment_pct",
  installmentPct: "installment_pct",
  platformPct: "platform_pct",
  marketingPct: "marketing_pct",
  returnsPct: "returns_pct",
  promoPct: "promo_pct",
  affiliateSharePct: "affiliate_share_pct",
  couponPct: "coupon_pct",
  commissionPct: "commission_pct",
};

// Cores da composição do preço (tokens; o lucro usa verde/vermelho conforme o sinal)
const SEGMENT_COLORS: Record<string, string> = {
  piece: "var(--navy)",
  loss: "var(--text-muted)",
  fixed: "var(--info)",
  order: "var(--commission-color)",
  tax: "var(--warning)",
  payment: "var(--pink-dark)",
  platform: "var(--pink-light)",
  marketing: "var(--error-text)",
  returns: "var(--error)",
  discount: "var(--warning-hover)",
  commission: "var(--info-hover)",
};

// Ids sorteados só nos cliques (navegador); o estado inicial usa ids fixos pra o HTML do servidor bater com o do navegador
const newId = () => crypto.randomUUID();
const newFabric = (index: number, id: string = newId()): FabricDraft => ({
  id,
  name: `Tecido ${index}`,
  values: { fabricPaid: "", fabricMeters: "", fabricPerPiece: "" },
});
const newPiece = (index: number, base?: PieceDraft, ssrPlaceholder = false): PieceDraft => ({
  id: ssrPlaceholder ? "piece-1" : newId(),
  name: `Peça ${index}`,
  collection: base?.collection ?? "",
  // Peça nova herda custos fixos, frete, taxas e afiliados da atual (costumam ser os mesmos na coleção); os custos da peça começam vazios
  values: base ? { ...base.values, ...PIECE_COST_DEFAULTS } : SHARED_DEFAULTS,
  fabrics: [ssrPlaceholder ? newFabric(1, "fabric-1") : newFabric(1)],
  margin: base?.margin ?? "20",
  round90: base?.round90 ?? true,
  testPrice: "",
});

const toNumber = (value: string) => {
  const n = parseCurrencyInput(value);
  return Number.isFinite(n) ? n : 0;
};

const formatPct = (value: number) =>
  `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(value)}%`;

function UnitTag({ unit }: { unit: Unit }) {
  return <span className="text-xs font-bold text-muted">{unit}</span>;
}

/** Número do banco no campo de texto (vazio quando 0, menos nos que têm padrão). */
const fieldText = (value: number) => (value ? String(value).replace(".", ",") : "");

function fromRow(row: PricingPieceWithFabrics): PieceDraft {
  const values = Object.fromEntries(
    (Object.keys(COLUMN) as SharedKey[]).map((key) => [key, fieldText(Number(row[COLUMN[key]]))]),
  ) as Record<SharedKey, string>;
  return {
    id: row.id,
    name: row.name,
    collection: row.collection ?? "",
    values,
    fabrics: row.pricing_fabrics.map((f) => ({
      id: f.id,
      name: f.name,
      values: {
        fabricPaid: fieldText(Number(f.fabric_paid)),
        fabricMeters: fieldText(Number(f.fabric_meters)),
        fabricPerPiece: fieldText(Number(f.fabric_per_piece)),
      },
    })),
    margin: fieldText(Number(row.margin_pct)),
    round90: row.round_90,
    testPrice: "",
  };
}

function toBody(piece: PieceDraft): SavePricingPieceBody {
  const numbers = Object.fromEntries(
    (Object.keys(COLUMN) as SharedKey[]).map((key) => [COLUMN[key], toNumber(piece.values[key])]),
  ) as Omit<SavePricingPieceBody["piece"], "id" | "name" | "collection" | "margin_pct" | "round_90">;
  return {
    piece: { id: piece.id, name: piece.name.trim(), collection: piece.collection.trim(), ...numbers, margin_pct: toNumber(piece.margin), round_90: piece.round90 },
    fabrics: piece.fabrics.map((f) => ({
      id: f.id,
      name: f.name.trim(),
      fabric_paid: toNumber(f.values.fabricPaid),
      fabric_meters: toNumber(f.values.fabricMeters),
      fabric_per_piece: toNumber(f.values.fabricPerPiece),
    })),
  };
}

/** Assinatura do que é salvo (o "testar preço" não entra), pra saber se há alteração pendente. */
const snapshot = (piece: PieceDraft) => JSON.stringify({ ...piece, testPrice: "" });

function toFabricOption(fabric: FabricDraft): FabricOption {
  return {
    fabricPaid: toNumber(fabric.values.fabricPaid),
    fabricMeters: toNumber(fabric.values.fabricMeters),
    fabricPerPiece: toNumber(fabric.values.fabricPerPiece),
  };
}

export default function CalculadoraPage() {
  // Rascunho fixo só pro primeiro render (servidor e navegador iguais); troca pelas peças salvas ao carregar
  const [pieces, setPieces] = useState<PieceDraft[]>(() => [newPiece(1, undefined, true)]);
  const [activeId, setActiveId] = useState(pieces[0].id);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSnapshots, setSavedSnapshots] = useState<Record<string, string>>({});
  const { addToast } = useToast();
  const confirm = useConfirmDialog();
  const piece = pieces.find((p) => p.id === activeId) ?? pieces[0];
  const isSaved = piece.id in savedSnapshots;
  const isDirty = savedSnapshots[piece.id] !== snapshot(piece);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/pricing-pieces");
        const result: { data?: PricingPieceWithFabrics[]; error?: string } = await res.json();
        if (!res.ok) throw new Error(result.error);
        if (cancelled) return;
        const loaded = (result.data ?? []).map(fromRow);
        const list = loaded.length ? loaded : [newPiece(1)];
        setPieces(list);
        setActiveId(list[0].id);
        setSavedSnapshots(Object.fromEntries(loaded.map((p) => [p.id, snapshot(p)])));
      } catch (err) {
        if (cancelled) return;
        const fresh = newPiece(1);
        setPieces([fresh]);
        setActiveId(fresh.id);
        addToast({ message: getErrorMessage(err, "Erro ao carregar as peças salvas"), type: "error" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [addToast]);

  const savePiece = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/pricing-pieces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toBody(piece)),
      });
      const result: { error?: string } = await res.json();
      if (!res.ok) throw new Error(result.error);
      setSavedSnapshots((prev) => ({ ...prev, [piece.id]: snapshot(piece) }));
      addToast({ message: `${piece.name || "Peça"} salva.`, type: "success" });
    } catch (err) {
      addToast({ message: getErrorMessage(err, "Erro ao salvar a peça"), type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const updatePiece = (patch: Partial<PieceDraft>) =>
    setPieces((prev) => prev.map((p) => (p.id === piece.id ? { ...p, ...patch } : p)));
  const setShared = (key: SharedKey, value: string) => updatePiece({ values: { ...piece.values, [key]: value } });
  const updateFabric = (id: string, patch: Partial<FabricDraft>) =>
    updatePiece({ fabrics: piece.fabrics.map((f) => (f.id === id ? { ...f, ...patch } : f)) });

  const addPiece = () => {
    const created = newPiece(pieces.length + 1, piece);
    setPieces((prev) => [...prev, created]);
    setActiveId(created.id);
  };
  const duplicatePiece = () => {
    const copy: PieceDraft = {
      ...piece,
      id: newId(),
      name: `${piece.name || "Peça"} (cópia)`,
      fabrics: piece.fabrics.map((f) => ({ ...f, id: newId(), values: { ...f.values } })),
      values: { ...piece.values },
      testPrice: "",
    };
    setPieces((prev) => [...prev, copy]);
    setActiveId(copy.id);
  };

  const removePiece = async () => {
    if (isSaved) {
      const confirmed = await confirm({
        title: "Excluir peça",
        message: `Excluir "${piece.name || "Sem nome"}" e os tecidos dela? Isso não pode ser desfeito.`,
        confirmText: "Excluir",
        cancelText: "Cancelar",
        type: "danger",
      });
      if (!confirmed) return;
      try {
        const res = await fetch(`/api/admin/pricing-pieces/${piece.id}`, { method: "DELETE" });
        const result: { error?: string } = await res.json();
        if (!res.ok) throw new Error(result.error);
      } catch (err) {
        addToast({ message: getErrorMessage(err, "Erro ao excluir a peça"), type: "error" });
        return;
      }
    }
    const rest = pieces.filter((p) => p.id !== piece.id);
    const next = rest.length ? rest : [newPiece(1)];
    setPieces(next);
    setActiveId(next[0].id);
  };
  const resetPiece = () => updatePiece({ values: SHARED_DEFAULTS, fabrics: [newFabric(1)], margin: "20", testPrice: "" });

  const shared = useMemo(
    () =>
      ({
        ...Object.fromEntries(Object.entries(piece.values).map(([k, v]) => [k, toNumber(v)])),
        fabricPaid: 0,
        fabricMeters: 0,
        fabricPerPiece: 0,
      }) as unknown as PricingInputs,
    [piece.values],
  );
  const fabricOptions = piece.fabrics.map(toFabricOption);
  const averageInputs = averageFabricInputs(shared, fabricOptions);

  const margin = toNumber(piece.margin);
  const rawAverage = priceForMargin(averageInputs, margin);
  const suggested = rawAverage !== null && piece.round90 ? roundUpTo90(rawAverage) : rawAverage;
  const minimum = priceForMargin(averageInputs, 0);
  const typedPrice = toNumber(piece.testPrice);
  const priceInUse = typedPrice > 0 ? typedPrice : suggested;
  const analysis = priceInUse ? analyzePrice(averageInputs, priceInUse) : null;
  const hasCost = averageInputs.fabricPaid + shared.productCost + shared.materialsCost + shared.packagingCost + shared.inboundFreight + shared.otherCost > 0;

  const collections = [...new Set(pieces.map((p) => p.collection.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  const pieceOptions = [...pieces]
    .sort(
      (a, b) =>
        (a.collection || "~").localeCompare(b.collection || "~", "pt-BR") || a.name.localeCompare(b.name, "pt-BR"),
    )
    .map((p) => ({
      value: p.id,
      label: `${p.collection.trim() || "Sem coleção"} · ${p.name.trim() || "Sem nome"}${
        savedSnapshots[p.id] !== snapshot(p) ? " (não salva)" : ""
      }`,
    }));

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton height="64px" />
        <Skeleton height="140px" />
        <Skeleton height="360px" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="page-title">Calculadora de preços</h2>
          <p className="page-subtitle">
            Monte cada peça da coleção com os tecidos que quer testar e veja o preço médio, o lucro e pra onde vai cada real. Salve cada peça pra continuar depois.
          </p>
        </div>
      </div>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-3 [&_.input-field-container]:mb-0">
          <div className="min-w-[240px] flex-1">
            <Select
              label={`Peça (${pieces.length})`}
              placeholder="Buscar pela peça ou coleção"
              options={pieceOptions}
              clearable={false}
              value={piece.id}
              onChange={(v) => typeof v === "string" && setActiveId(v)}
            />
          </div>
          <Button variant="transparent" outline size="sm" className="w-auto" onClick={addPiece}>
            <FontAwesomeIcon icon={faPlus} />
            Nova peça
          </Button>
          <Button variant="transparent" outline size="sm" className="w-auto" onClick={duplicatePiece}>
            <FontAwesomeIcon icon={faClone} />
            Duplicar
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3 [&_.input-field-container]:mb-0">
          <div className="min-w-[200px] flex-1">
            <Input
              id="calc-piece-name"
              label="Nome da peça"
              placeholder="ex.: Roupa UV"
              value={piece.name}
              onChange={(e) => updatePiece({ name: e.target.value })}
            />
          </div>
          <div className="min-w-[160px] flex-1">
            <Input
              id="calc-piece-collection"
              label="Coleção"
              placeholder="ex.: Verão 2026"
              list="calc-collections"
              value={piece.collection}
              onChange={(e) => updatePiece({ collection: e.target.value })}
            />
            <datalist id="calc-collections">
              {collections.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <Button size="sm" className="w-auto" onClick={savePiece} loading={saving} disabled={!isDirty && isSaved}>
            {!saving && <FontAwesomeIcon icon={faFloppyDisk} />}
            {isSaved && !isDirty ? "Salva" : "Salvar peça"}
          </Button>
          <Button variant="transparent" outline size="sm" className="w-auto" onClick={resetPiece}>
            <FontAwesomeIcon icon={faRotateLeft} />
            Limpar peça
          </Button>
          <Button
            variant="danger"
            outline
            size="sm"
            className="w-auto"
            onClick={removePiece}
          >
            <FontAwesomeIcon icon={faTrash} />
            Excluir peça
          </Button>
        </div>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex flex-col gap-6">
          <Card className="p-4 sm:p-5">
            <div className="mb-4 flex items-start gap-3">
              <div className="icon-tile icon-tile--sm">
                <FontAwesomeIcon icon={faScroll} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-main">Tecidos</h3>
                <p className="text-xs text-muted">
                  Cada tecido que você quer testar nessa peça, pela metragem comprada. O preço médio considera todos.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {piece.fabrics.map((fabric, index) => {
                const option = fabricOptions[index];
                const perPiece = fabricCostPerPiece(option);
                return (
                  <div key={fabric.id} className="rounded-lg border border-line p-3">
                    <div className="mb-2 flex items-end gap-2 [&_.input-field-container]:mb-0">
                      <div className="min-w-0 flex-1">
                        <Input
                          id={`calc-fabric-name-${fabric.id}`}
                          label="Tecido"
                          value={fabric.name}
                          onChange={(e) => updateFabric(fabric.id, { name: e.target.value })}
                        />
                      </div>
                      <Button
                        variant="transparent"
                        circle
                        size="sm"
                        onClick={() => updatePiece({ fabrics: piece.fabrics.filter((f) => f.id !== fabric.id) })}
                        disabled={piece.fabrics.length === 1}
                        aria-label={`Remover ${fabric.name || "tecido"}`}
                      >
                        <FontAwesomeIcon icon={faXmark} />
                      </Button>
                    </div>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-x-3 [&_.input-field-container]:mb-2">
                      <Input
                        id={`calc-fabric-paid-${fabric.id}`}
                        label="Valor pago"
                        inputMode="decimal"
                        placeholder="0,00"
                        value={fabric.values.fabricPaid}
                        onChange={(e) => updateFabric(fabric.id, { values: { ...fabric.values, fabricPaid: e.target.value } })}
                        icon={<UnitTag unit="R$" />}
                      />
                      <Input
                        id={`calc-fabric-meters-${fabric.id}`}
                        label="Metros comprados"
                        inputMode="decimal"
                        placeholder="ex.: 50"
                        value={fabric.values.fabricMeters}
                        onChange={(e) => updateFabric(fabric.id, { values: { ...fabric.values, fabricMeters: e.target.value } })}
                        suffix={<UnitTag unit="m" />}
                      />
                      <Input
                        id={`calc-fabric-per-piece-${fabric.id}`}
                        label="Gasto por peça"
                        inputMode="decimal"
                        placeholder="ex.: 0,6"
                        value={fabric.values.fabricPerPiece}
                        onChange={(e) => updateFabric(fabric.id, { values: { ...fabric.values, fabricPerPiece: e.target.value } })}
                        suffix={<UnitTag unit="m" />}
                      />
                    </div>
                    {option.fabricMeters > 0 && (
                      <p className="text-xs text-muted">
                        {formatCurrency(option.fabricPaid / option.fabricMeters)} o metro
                        {option.fabricPerPiece > 0 && (
                          <>
                            {" "}→ <strong className="text-main">{formatCurrency(perPiece)} por peça</strong> (dá{" "}
                            {formatNumber(Math.floor(option.fabricMeters / option.fabricPerPiece))} peças)
                          </>
                        )}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            <Button
              variant="transparent"
              outline
              size="sm"
              className="mt-3 w-auto"
              onClick={() => updatePiece({ fabrics: [...piece.fabrics, newFabric(piece.fabrics.length + 1)] })}
            >
              <FontAwesomeIcon icon={faPlus} />
              Adicionar tecido
            </Button>
          </Card>

          {GROUPS.map((group) => (
            <Card key={group.title} className="p-4 sm:p-5">
              <div className="mb-4 flex items-start gap-3">
                <div className="icon-tile icon-tile--sm">
                  <FontAwesomeIcon icon={group.icon} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-main">{group.title}</h3>
                  <p className="text-xs text-muted">{group.hint}</p>
                </div>
              </div>
              <div className="grid gap-x-4 sm:grid-cols-2 [&_.input-field-container]:mb-3">
                {group.fields.map((field) => (
                  <Input
                    key={field.key}
                    id={`calc-${field.key}`}
                    label={field.label}
                    inputMode="decimal"
                    placeholder={field.placeholder ?? (field.unit === "R$" ? "0,00" : "0")}
                    value={piece.values[field.key]}
                    onChange={(e) => setShared(field.key, e.target.value)}
                    icon={field.unit === "R$" ? <UnitTag unit="R$" /> : undefined}
                    suffix={field.unit !== "R$" ? <UnitTag unit={field.unit} /> : undefined}
                  />
                ))}
              </div>
            </Card>
          ))}
        </div>

        <div className="flex flex-col gap-6 lg:sticky lg:top-6">
          <Card className="p-4 sm:p-5">
            <div className="grid grid-cols-2 gap-x-4 [&_.input-field-container]:mb-3">
              <Input
                id="calc-margin"
                label="Margem desejada"
                inputMode="decimal"
                value={piece.margin}
                onChange={(e) => updatePiece({ margin: e.target.value })}
                suffix={<UnitTag unit="%" />}
              />
              <Input
                id="calc-test-price"
                label="Testar um preço"
                inputMode="decimal"
                placeholder="opcional"
                value={piece.testPrice}
                onChange={(e) => updatePiece({ testPrice: e.target.value })}
                icon={<UnitTag unit="R$" />}
              />
            </div>
            <Checkbox label="Arredondar para ,90" checked={piece.round90} onChange={(v) => updatePiece({ round90: v })} />

            <div className="mt-5 rounded-lg bg-soft p-4 text-center">
              <p className="text-xs font-semibold text-muted">
                {typedPrice > 0
                  ? "Preço testado"
                  : piece.fabrics.length > 1
                    ? `Preço médio entre ${piece.fabrics.length} tecidos`
                    : "Preço sugerido"}
              </p>
              <p className="text-3xl font-extrabold text-main">{priceInUse ? formatCurrency(priceInUse) : "—"}</p>
              {typedPrice <= 0 && rawAverage !== null && piece.round90 && (
                <p className="text-xs text-muted">sem arredondar: {formatCurrency(rawAverage)}</p>
              )}
              {rawAverage === null && typedPrice <= 0 && (
                <p className="mt-1 text-xs text-danger">
                  {hasCost
                    ? "Taxas, descontos e margem somam 100% ou mais: não existe preço que feche essa conta."
                    : "Preencha um tecido ou o custo da peça pra começar."}
                </p>
              )}
            </div>

            {analysis && (
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-muted">Lucro médio por peça</dt>
                  <dd className={`text-lg font-extrabold ${analysis.profit >= 0 ? "text-success" : "text-danger"}`}>
                    {formatCurrency(analysis.profit)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Margem média</dt>
                  <dd className={`text-lg font-extrabold ${analysis.marginPct >= 0 ? "text-success" : "text-danger"}`}>
                    {formatPct(analysis.marginPct)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Custo médio por peça</dt>
                  <dd className="font-bold text-main">{formatCurrency(analysis.unitCost)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Markup</dt>
                  <dd className="font-bold text-main">{formatNumber(Math.round(analysis.markup * 100) / 100)}x</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Recebido por peça</dt>
                  <dd className="font-bold text-main">{formatCurrency(analysis.received)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Preço mínimo (lucro zero)</dt>
                  <dd className="font-bold text-main">{minimum !== null ? formatCurrency(minimum) : "—"}</dd>
                </div>
                {analysis.breakEvenUnits !== null && (
                  <div className="col-span-2">
                    <dt className="text-xs text-muted">Peças por mês pra pagar os custos fixos</dt>
                    <dd className="font-bold text-main">{formatNumber(analysis.breakEvenUnits)}</dd>
                  </div>
                )}
              </dl>
            )}
          </Card>

          {priceInUse && piece.fabrics.length > 1 && (
            <Card className="p-4 sm:p-5">
              <h3 className="text-sm font-bold text-main">Por tecido</h3>
              <p className="mb-3 text-xs text-muted">
                O preço ideal de cada tecido e quanto cada um rende vendendo a {formatCurrency(priceInUse)}.
              </p>
              <div className="mini-table-wrap">
                <table className="mini-table">
                  <thead>
                    <tr>
                      <th>Tecido</th>
                      <th className="num w-px whitespace-nowrap">Custo</th>
                      <th className="num w-px whitespace-nowrap">Preço ideal</th>
                      <th className="num w-px whitespace-nowrap">Margem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {piece.fabrics.map((fabric, index) => {
                      const inputs = { ...shared, ...fabricOptions[index] };
                      const ideal = priceForMargin(inputs, margin);
                      const atPrice = analyzePrice(inputs, priceInUse);
                      return (
                        <tr key={fabric.id}>
                          <td className="font-semibold">{fabric.name || `Tecido ${index + 1}`}</td>
                          <td className="num whitespace-nowrap">{formatCurrency(atPrice.unitCost)}</td>
                          <td className="num whitespace-nowrap">
                            {ideal !== null ? formatCurrency(piece.round90 ? roundUpTo90(ideal) : ideal) : "—"}
                          </td>
                          <td className={`num whitespace-nowrap font-bold ${atPrice.marginPct >= 0 ? "text-success" : "text-danger"}`}>
                            {formatPct(atPrice.marginPct)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {analysis && (
            <Card className="p-4 sm:p-5">
              <h3 className="mb-3 text-sm font-bold text-main">Pra onde vai o preço</h3>
              <div className="mb-4 flex h-3 overflow-hidden rounded-full bg-soft" aria-hidden="true">
                {analysis.breakdown
                  .filter((item) => item.value > 0)
                  .map((item) => (
                    <span
                      key={item.key}
                      style={{
                        width: `${(item.value / analysis.price) * 100}%`,
                        background: item.key === "profit" ? "var(--success)" : SEGMENT_COLORS[item.key],
                      }}
                    />
                  ))}
              </div>
              <ul className="flex flex-col gap-2 text-sm">
                {analysis.breakdown
                  .filter((item) => item.value !== 0)
                  .map((item) => (
                    <li key={item.key} className="flex items-center gap-2">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{
                          background:
                            item.key === "profit"
                              ? item.value >= 0
                                ? "var(--success)"
                                : "var(--error)"
                              : SEGMENT_COLORS[item.key],
                        }}
                      />
                      <span className="min-w-0 flex-1 text-muted">{item.label}</span>
                      <span className={`font-semibold ${item.key === "profit" && item.value < 0 ? "text-danger" : "text-main"}`}>
                        {formatCurrency(item.value)}
                      </span>
                      <span className="w-12 text-right text-xs text-muted">
                        {formatPct((item.value / analysis.price) * 100)}
                      </span>
                    </li>
                  ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

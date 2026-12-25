import React, { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faClone,
  faFloppyDisk,
  faPlus,
  faScroll,
  faTrash,
  type IconDefinition,
} from "@fortawesome/free-solid-svg-icons";
import { Badge } from "@/src/components/ui/Badge";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Checkbox } from "@/src/components/ui/Checkbox";
import { ExpandRow } from "@/src/components/ui/ExpandRow";
import { FabricEstimateModal } from "@/src/components/ui/FabricEstimateModal";
import { Input } from "@/src/components/ui/Input";
import { Select } from "@/src/components/ui/Select";
import { MODAL_EXIT_MS } from "@/src/components/ui/Modal";
import { usePresence } from "@/src/hooks/usePresence";
import { formatCurrency, formatNumber } from "@/src/lib/utils";
import type { PricingCategory, PricingFabric } from "@/src/types/pricing";
import { categoryOptions, fieldText, PIECE_COSTS, pricePerMeter, STORE_COSTS, toNumber, type FabricLink, type FieldDef, type PieceDraft } from "./drafts";
import { PricePanel } from "./PricePanel";
import { UnitTag } from "./UnitTag";

interface PieceEditorProps {
  piece: PieceDraft;
  fabrics: PricingFabric[];
  categories: PricingCategory[];
  collections: string[];
  dirty: boolean;
  saving: boolean;
  onChange: (patch: Partial<PieceDraft>) => void;
  onBack: () => void;
  onSave: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onNewFabric: () => void;
}

function SectionHead({ icon, title, hint }: { icon: IconDefinition; title: string; hint: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <div className="icon-tile icon-tile--sm">
        <FontAwesomeIcon icon={icon} />
      </div>
      <div>
        <h3 className="text-sm font-bold text-main">{title}</h3>
        <p className="text-xs text-muted">{hint}</p>
      </div>
    </div>
  );
}

/** Tela de uma roupa: os tecidos que ela usa, os custos e o preço ao lado. */
export function PieceEditor({
  piece,
  fabrics,
  categories,
  collections,
  dirty,
  saving,
  onChange,
  onBack,
  onSave,
  onDuplicate,
  onDelete,
  onNewFabric,
}: PieceEditorProps) {
  const [estimatingId, setEstimatingId] = useState<string | null>(null);
  const [estimateOpen, setEstimateOpen] = useState(false);
  const { mounted: estimateMounted } = usePresence(estimateOpen, MODAL_EXIT_MS);
  const estimating = fabrics.find((f) => f.id === estimatingId);
  const named = piece.name.trim() !== "";

  const setLink = (fabricId: string, meters: string) =>
    onChange({ links: piece.links.map((l): FabricLink => (l.fabricId === fabricId ? { fabricId, meters } : l)) });
  const toggleFabric = (fabricId: string, checked: boolean) =>
    onChange({ links: checked ? [...piece.links, { fabricId, meters: "" }] : piece.links.filter((l) => l.fabricId !== fabricId) });

  const openEstimate = (fabricId: string) => {
    setEstimatingId(fabricId);
    setEstimateOpen(true);
  };

  const renderFields = (fields: FieldDef[]) => (
    <div className="grid gap-x-4 sm:grid-cols-2 [&_.input-field-container]:mb-3">
      {fields.map((field) => (
        <Input
          key={field.key}
          id={`calc-${field.key}`}
          label={field.label}
          inputMode="decimal"
          placeholder={field.placeholder ?? (field.unit === "R$" ? "0,00" : "0")}
          value={piece.values[field.key]}
          onChange={(e) => onChange({ values: { ...piece.values, [field.key]: e.target.value } })}
          icon={field.unit === "R$" ? <UnitTag unit="R$" /> : undefined}
          suffix={field.unit !== "R$" ? <UnitTag unit={field.unit} /> : undefined}
        />
      ))}
    </div>
  );

  return (
    <div className="view-enter flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="transparent" circle size="md" className="shrink-0" aria-label="Voltar para a pasta da roupa" onClick={onBack}>
            <FontAwesomeIcon icon={faArrowLeft} />
          </Button>
          <h2 className="page-title min-w-0 break-words">{piece.name.trim() || "Nova roupa"}</h2>
          {dirty && <Badge tone="warning">Não salva</Badge>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="danger" outline size="sm" className="w-auto" onClick={onDelete}>
            <FontAwesomeIcon icon={faTrash} />
            Excluir
          </Button>
          <Button variant="transparent" outline size="sm" className="w-auto" onClick={onDuplicate}>
            <FontAwesomeIcon icon={faClone} />
            Duplicar
          </Button>
          <Button size="sm" className="w-auto" onClick={onSave} loading={saving} disabled={!dirty || !named} title={named ? undefined : "Dê um nome pra roupa"}>
            {!saving && <FontAwesomeIcon icon={faFloppyDisk} />}
            {dirty ? "Salvar roupa" : "Salva"}
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="p-4 sm:p-5">
            <div className="grid gap-x-4 sm:grid-cols-2 [&_.input-field-container]:mb-3">
              <div className="sm:col-span-2">
                <Input
                  id="calc-piece-name"
                  label="Nome da roupa"
                  placeholder="ex.: Pijama Americano"
                  maxLength={120}
                  value={piece.name}
                  onChange={(e) => onChange({ name: e.target.value })}
                />
              </div>
              <Select
                label="Categoria"
                placeholder="Sem categoria"
                options={categoryOptions(categories)}
                value={piece.categoryId}
                onChange={(value) => onChange({ categoryId: typeof value === "string" ? value : null })}
              />
              <Input
                id="calc-piece-collection"
                label="Coleção (opcional)"
                placeholder="ex.: Natal 2026"
                list="calc-collections"
                maxLength={80}
                value={piece.collection}
                onChange={(e) => onChange({ collection: e.target.value })}
              />
              <datalist id="calc-collections">
                {collections.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </Card>

          <Card className="p-4 sm:p-5">
            <SectionHead icon={faScroll} title="Tecidos desta roupa" hint="Marque em quais tecidos ela vai ser feita. Cada um é uma versão da roupa, e o preço é a média entre eles." />
            {fabrics.length === 0 && <p className="mb-3 text-sm text-muted">Você ainda não tem tecido cadastrado.</p>}
            <ul className="divide-y divide-line tabular-nums">
              {fabrics.map((fabric) => {
                const link = piece.links.find((l) => l.fabricId === fabric.id);
                const meters = toNumber(link?.meters ?? "");
                const perMeter = pricePerMeter(fabric);
                return (
                  <li key={fabric.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <Checkbox
                      className="min-h-10 min-w-0 flex-1 basis-52 items-center"
                      checked={!!link}
                      onChange={(checked) => toggleFabric(fabric.id, checked)}
                      label={
                        <>
                          <span className="font-semibold">{fabric.name}</span>
                          <span className="block text-xs text-muted">{formatCurrency(perMeter)} o metro</span>
                        </>
                      }
                    />
                    {link && (
                      <div className="view-enter flex w-full flex-wrap items-center gap-3 sm:w-auto [&_.input-field-container]:mb-0">
                        <div className="w-32">
                          <Input
                            id={`calc-meters-${fabric.id}`}
                            aria-label={`Metros de ${fabric.name} por roupa`}
                            inputMode="decimal"
                            placeholder="ex.: 0,2"
                            value={link.meters}
                            onChange={(e) => setLink(fabric.id, e.target.value)}
                            suffix={<UnitTag unit="m" />}
                          />
                        </div>
                        <Button variant="transparent" outline size="sm" className="w-auto" onClick={() => openEstimate(fabric.id)}>
                          Estimar
                        </Button>
                        <span className="min-w-20 text-right">
                          <span className="block text-sm font-bold text-main">{meters > 0 ? formatCurrency(perMeter * meters) : "—"}</span>
                          <span className="block text-xs text-muted">
                            {meters > 0 ? `dá ${formatNumber(Math.floor(fabric.meters / meters + 1e-9))} roupas` : "por roupa"}
                          </span>
                        </span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <Button variant="transparent" outline size="sm" className="mt-3 w-auto" onClick={onNewFabric}>
              <FontAwesomeIcon icon={faPlus} />
              Cadastrar outro tecido
            </Button>
          </Card>

          <Card className="p-4 sm:p-5">
            <SectionHead icon={PIECE_COSTS.icon} title={PIECE_COSTS.title} hint={PIECE_COSTS.hint} />
            {renderFields(PIECE_COSTS.fields)}
          </Card>

          <section className="flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-bold text-main">Custos da loja e taxas</h3>
              <p className="text-xs text-muted">Preencha uma vez: as próximas roupas já nascem com esses valores.</p>
            </div>
            {STORE_COSTS.map((group) => {
              const filled = group.fields.filter((f) => toNumber(piece.values[f.key]) > 0).length;
              return (
                <ExpandRow
                  key={group.title}
                  header={
                    <>
                      <FontAwesomeIcon icon={group.icon} className="w-5 text-brand" />
                      <span className="min-w-0 flex-1 text-sm font-semibold text-main">{group.title}</span>
                      <span className="text-xs text-muted">
                        {filled} de {group.fields.length}
                      </span>
                    </>
                  }
                >
                  <p className="pb-3 text-xs text-muted">{group.hint}</p>
                  {renderFields(group.fields)}
                </ExpandRow>
              );
            })}
          </section>
        </div>

        <PricePanel piece={piece} fabrics={fabrics} onChange={onChange} />
      </div>

      {estimateMounted && estimating && (
        <FabricEstimateModal
          isOpen={estimateOpen}
          onClose={() => setEstimateOpen(false)}
          pricePerMeter={pricePerMeter(estimating)}
          fabricWidth={estimating.width}
          onApply={(value) => setLink(estimating.id, fieldText(value))}
        />
      )}
    </div>
  );
}

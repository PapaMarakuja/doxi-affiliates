"use client";

import React, { useState } from "react";
import { Modal } from "@/src/components/ui/Modal";
import { Button } from "@/src/components/ui/Button";
import { Checkbox } from "@/src/components/ui/Checkbox";
import { Input } from "@/src/components/ui/Input";
import { Select } from "@/src/components/ui/Select";
import { DOG_SIZES, estimateFabric, formatCurrency, formatNumber, parseCurrencyInput } from "@/src/lib/utils";

interface FabricEstimateModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Preço do metro corrido; 0 enquanto o tecido não tem valor e metragem. */
  pricePerMeter: number;
  /** Largura do rolo em metros; 0 = não informada (começa em 1,5). */
  fabricWidth: number;
  onApply: (meters: number) => void;
}

const ALL_SIZES = "all";
const SIZE_OPTIONS = [
  { value: ALL_SIZES, label: "Média de todos os tamanhos" },
  ...DOG_SIZES.map((s) => ({ value: s.size, label: `${s.size} (dorso ${s.length}, tórax ${s.chest}, pescoço ${s.neck} cm)` })),
];

const formatArea = (cm2: number) => `${formatNumber(Math.round(cm2))} cm²`;

/** Estima o gasto de tecido de uma peça pela guia de medidas, com o retalho do corte. */
export function FabricEstimateModal({ isOpen, onClose, pricePerMeter, fabricWidth, onApply }: FabricEstimateModalProps) {
  const [size, setSize] = useState(ALL_SIZES);
  const [withSleeves, setWithSleeves] = useState(true);
  const [width, setWidth] = useState(fabricWidth > 0 ? String(fabricWidth).replace(".", ",") : "1,5");
  const [gap, setGap] = useState("10");

  const sizes = size === ALL_SIZES ? DOG_SIZES : DOG_SIZES.filter((s) => s.size === size);
  const estimate = estimateFabric(sizes, withSleeves, parseCurrencyInput(width), parseCurrencyInput(gap));
  const meters = Math.round(estimate.meters * 1000) / 1000; // o banco guarda 3 casas
  const scrapCost = (pricePerMeter * meters * estimate.scrapPct) / 100;

  const apply = () => {
    onApply(meters);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      id="fabric-estimate"
      title="Estimar gasto de tecido"
      footer={
        <Button onClick={apply} disabled={meters <= 0}>
          {meters > 0 ? `Usar ${formatNumber(meters)} m por peça` : "Informe a largura do tecido"}
        </Button>
      }
    >
      <Select
        label="Tamanho"
        options={SIZE_OPTIONS}
        value={size}
        onChange={(v) => typeof v === "string" && setSize(v)}
        clearable={false}
        appendTo="body"
      />
      <div className="grid grid-cols-2 gap-x-4">
        <Input
          id="estimate-width"
          label="Largura do tecido"
          inputMode="decimal"
          placeholder="ex.: 1,5"
          value={width}
          onChange={(e) => setWidth(e.target.value)}
          suffix={<span className="text-xs font-bold text-muted">m</span>}
        />
        <Input
          id="estimate-gap"
          label="Sobra entre moldes"
          inputMode="decimal"
          placeholder="ex.: 10"
          value={gap}
          onChange={(e) => setGap(e.target.value)}
          suffix={<span className="text-xs font-bold text-muted">%</span>}
        />
      </div>
      <Checkbox label="Com manga" checked={withSleeves} onChange={setWithSleeves} />

      <div className="mini-table-wrap mt-4">
        <table className="mini-table">
          <thead>
            <tr>
              <th>Pedaço</th>
              <th className="num whitespace-nowrap">Vira roupa</th>
              <th className="num whitespace-nowrap">Retalho</th>
            </tr>
          </thead>
          <tbody>
            {estimate.parts.map((part) => (
              <tr key={part.name}>
                <td>{part.name}</td>
                <td className="num whitespace-nowrap">{part.used > 0 ? formatArea(part.used) : "—"}</td>
                <td className="num whitespace-nowrap">{formatArea(part.scrap)}</td>
              </tr>
            ))}
            <tr className="font-bold">
              <td>Total</td>
              <td className="num whitespace-nowrap">{formatArea(estimate.total - estimate.scrap)}</td>
              <td className="num whitespace-nowrap">{formatArea(estimate.scrap)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-sm text-main">
        <strong>{formatNumber(Math.round(estimate.scrapPct))}% do tecido vira retalho</strong>
        {scrapCost > 0 && <> ({formatCurrency(scrapCost)} por peça)</>}.
      </p>
      <p className="mt-1 text-xs text-muted">
        Estimativa pela guia de medidas, contando que o resto da largura do rolo é usado em outras peças. O retalho já entra no
        gasto por peça, então não some ele de novo em &quot;Perdas e defeitos&quot;.
      </p>
    </Modal>
  );
}

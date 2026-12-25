import React from "react";
import { Card } from "@/src/components/ui/Card";
import { Checkbox } from "@/src/components/ui/Checkbox";
import { Input } from "@/src/components/ui/Input";
import { analyzePrice, formatCurrency, formatNumber, priceForMargin, roundUpTo90 } from "@/src/lib/utils";
import { formatPct, pricePiece, toNumber, type PieceDraft } from "./drafts";
import { UnitTag } from "./UnitTag";
import type { PricingFabric } from "@/src/types/pricing";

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

interface PricePanelProps {
  piece: PieceDraft;
  fabrics: PricingFabric[];
  onChange: (patch: Partial<PieceDraft>) => void;
}

/** Preço de venda (ou o sugerido, enquanto não tem), lucro e a composição do preço de uma roupa. */
export function PricePanel({ piece, fabrics, onChange }: PricePanelProps) {
  const { average, priced, pending, raw, suggested, salePrice, price, minimum, hasCost } = pricePiece(piece, fabrics);
  const margin = toNumber(piece.margin);
  const analysis = price ? analyzePrice(average, price) : null;

  return (
    <div className="flex flex-col gap-6 tabular-nums lg:sticky lg:top-6">
      <Card className="p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-x-4 [&_.input-field-container]:mb-3">
          <Input
            id="calc-margin"
            label="Margem desejada"
            inputMode="decimal"
            value={piece.margin}
            onChange={(e) => onChange({ margin: e.target.value })}
            suffix={<UnitTag unit="%" />}
          />
          <Input
            id="calc-sale-price"
            label="Preço de venda"
            inputMode="decimal"
            placeholder="opcional"
            value={piece.salePrice}
            onChange={(e) => onChange({ salePrice: e.target.value })}
            icon={<UnitTag unit="R$" />}
          />
        </div>
        <Checkbox label="Arredondar para ,90" checked={piece.round90} onChange={(v) => onChange({ round90: v })} />

        <div className="mt-5 rounded-lg bg-soft p-4 text-center">
          <p className="text-xs font-semibold text-muted">
            {salePrice > 0
              ? "Preço de venda"
              : priced.length > 1
                ? `Preço médio entre ${priced.length} tecidos`
                : "Preço sugerido"}
          </p>
          <p className="text-3xl font-extrabold text-main">{price ? formatCurrency(price) : "—"}</p>
          {salePrice > 0 && suggested !== null && (
            <p className="text-xs text-muted">
              Pra ter {formatPct(margin)} de margem bastaria {formatCurrency(suggested)}
            </p>
          )}
          {salePrice <= 0 && raw !== null && piece.round90 && (
            <p className="text-xs text-muted">sem arredondar: {formatCurrency(raw)}</p>
          )}
          {salePrice > 0 && !priced.length && (
            <p className="mt-1 text-xs text-warning">Falta o gasto de tecido: o lucro real é menor que o mostrado.</p>
          )}
          {pending > 0 && priced.length > 0 && (
            <p className="mt-1 text-xs text-warning">
              {pending === 1 ? "1 tecido marcado está sem gasto e ficou" : `${pending} tecidos marcados estão sem gasto e ficaram`} fora da média.
            </p>
          )}
          {raw === null && salePrice <= 0 && (
            <p className="mt-1 text-xs text-danger">
              {hasCost
                ? "Taxas, descontos e margem somam 100% ou mais: não existe preço que feche essa conta."
                : "Marque um tecido e informe o gasto pra ver o preço."}
            </p>
          )}
        </div>

        {analysis && (
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-muted">Lucro por roupa</dt>
              <dd className={`text-lg font-extrabold ${analysis.profit >= 0 ? "text-success" : "text-danger"}`}>
                {formatCurrency(analysis.profit)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Margem</dt>
              <dd className={`text-lg font-extrabold ${analysis.marginPct >= 0 ? "text-success" : "text-danger"}`}>
                {formatPct(analysis.marginPct)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Custo por roupa</dt>
              <dd className="font-bold text-main">{formatCurrency(analysis.unitCost)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Markup</dt>
              <dd className="font-bold text-main">{formatNumber(Math.round(analysis.markup * 100) / 100)}x</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Recebido por roupa</dt>
              <dd className="font-bold text-main">{formatCurrency(analysis.received)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Preço mínimo (lucro zero)</dt>
              <dd className="font-bold text-main">{minimum !== null ? formatCurrency(minimum) : "—"}</dd>
            </div>
            {analysis.breakEvenUnits !== null && (
              <div className="col-span-2">
                <dt className="text-xs text-muted">Roupas por mês pra pagar os custos fixos</dt>
                <dd className="font-bold text-main">{formatNumber(analysis.breakEvenUnits)}</dd>
              </div>
            )}
          </dl>
        )}
      </Card>

      {price && priced.length > 1 && (
        <Card className="p-4 sm:p-5">
          <h3 className="text-sm font-bold text-main">Por tecido</h3>
          <p className="mb-3 text-xs text-muted">
            O preço ideal de cada tecido e quanto cada um rende vendendo a {formatCurrency(price)}.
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
                {priced.map(({ fabric, inputs }) => {
                  const ideal = priceForMargin(inputs, margin);
                  const atPrice = analyzePrice(inputs, price);
                  return (
                    <tr key={fabric.id}>
                      <td className="font-semibold">{fabric.name}</td>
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
  );
}

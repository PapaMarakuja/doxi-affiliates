"use client";

import React, { useState } from "react";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Modal } from "@/src/components/ui/Modal";
import { useToast } from "@/src/contexts/ToastContext";
import { formatCurrency, getErrorMessage } from "@/src/lib/utils";
import type { PricingFabric, SavePricingFabricBody } from "@/src/types/pricing";
import { fieldText, toNumber } from "./drafts";
import { UnitTag } from "./UnitTag";

interface FabricFormModalProps {
  isOpen: boolean;
  /** null = tecido novo. */
  fabric: PricingFabric | null;
  onClose: () => void;
  onSaved: (fabric: PricingFabric) => void;
}

/** Cadastro de um tecido comprado. Monte só quando for abrir: os campos partem do `fabric`. */
export function FabricFormModal({ isOpen, fabric, onClose, onSaved }: FabricFormModalProps) {
  const { addToast } = useToast();
  const [id] = useState(() => fabric?.id ?? crypto.randomUUID());
  const [name, setName] = useState(fabric?.name ?? "");
  const [meters, setMeters] = useState(fieldText(fabric?.meters ?? 0));
  const [paid, setPaid] = useState(fieldText(fabric?.paid ?? 0));
  const [width, setWidth] = useState(fieldText(fabric?.width ?? 0));
  const [saving, setSaving] = useState(false);

  const complete = name.trim() !== "" && toNumber(meters) > 0 && toNumber(paid) > 0;

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!complete || saving || !isOpen) return;
    setSaving(true);
    try {
      const body: SavePricingFabricBody = { id, name: name.trim(), paid: toNumber(paid), meters: toNumber(meters), width: toNumber(width) };
      const res = await fetch("/api/admin/pricing-fabrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result: { data?: PricingFabric; error?: string } = await res.json();
      if (!res.ok || !result.data) throw new Error(result.error);
      addToast({ message: `${result.data.name} salvo.`, type: "success" });
      onSaved(result.data);
      onClose();
    } catch (err) {
      addToast({ message: getErrorMessage(err, "Erro ao salvar o tecido"), type: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      id="fabric-form"
      title={fabric ? "Editar tecido" : "Novo tecido"}
      footer={
        <Button type="submit" form="fabric-form-fields" loading={saving} disabled={!complete}>
          Salvar tecido
        </Button>
      }
    >
      <form id="fabric-form-fields" onSubmit={save}>
        <Input id="fabric-name" label="Nome" placeholder="ex.: Malha Dior" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        <div className="grid grid-cols-2 gap-x-4">
          <Input
            id="fabric-meters"
            label="Metros comprados"
            inputMode="decimal"
            placeholder="ex.: 4,5"
            value={meters}
            onChange={(e) => setMeters(e.target.value)}
            suffix={<UnitTag unit="m" />}
          />
          <Input
            id="fabric-paid"
            label="Total pago"
            inputMode="decimal"
            placeholder="0,00"
            value={paid}
            onChange={(e) => setPaid(e.target.value)}
            icon={<UnitTag unit="R$" />}
          />
        </div>
        <Input
          id="fabric-width"
          label="Largura do rolo (opcional)"
          inputMode="decimal"
          placeholder="ex.: 1,6"
          value={width}
          onChange={(e) => setWidth(e.target.value)}
          suffix={<UnitTag unit="m" />}
        />
        <p className="text-sm text-muted">
          {complete ? (
            <>
              O metro sai a <strong className="text-main">{formatCurrency(toNumber(paid) / toNumber(meters))}</strong>.
            </>
          ) : (
            "A largura ajuda a estimar quanto tecido vai em cada roupa."
          )}
        </p>
      </form>
    </Modal>
  );
}

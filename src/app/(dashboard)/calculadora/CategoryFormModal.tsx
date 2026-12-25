"use client";

import React, { useState } from "react";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Modal } from "@/src/components/ui/Modal";
import { Select } from "@/src/components/ui/Select";
import { useToast } from "@/src/contexts/ToastContext";
import { categoryBranch, categoryProblem, getErrorMessage } from "@/src/lib/utils";
import type { PricingCategory, SavePricingCategoryBody } from "@/src/types/pricing";
import { categoryOptions } from "./drafts";

interface CategoryFormModalProps {
  isOpen: boolean;
  /** null = categoria nova. */
  category: PricingCategory | null;
  /** Onde a nova nasce: a pasta aberta. */
  parentId: string | null;
  categories: PricingCategory[];
  onClose: () => void;
  onSave: (category: SavePricingCategoryBody) => Promise<PricingCategory>;
}

/** Cadastro de uma categoria (pasta). Monte só quando for abrir: os campos partem da `category`. */
export function CategoryFormModal({ isOpen, category, parentId, categories, onClose, onSave }: CategoryFormModalProps) {
  const { addToast } = useToast();
  const [id] = useState(() => category?.id ?? crypto.randomUUID());
  const [name, setName] = useState(category?.name ?? "");
  const [parent, setParent] = useState(category ? category.parent_id : parentId);
  const [saving, setSaving] = useState(false);

  const draft: SavePricingCategoryBody = { id, parent_id: parent, name: name.trim() };
  const problem = draft.name ? categoryProblem(categories, draft) : null;
  const branch = categoryBranch(categories, id);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.name || problem || saving || !isOpen) return;
    setSaving(true);
    try {
      const saved = await onSave(draft);
      addToast({ message: `${saved.name} salva.`, type: "success" });
      onClose();
    } catch (err) {
      addToast({ message: getErrorMessage(err, "Erro ao salvar a categoria"), type: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      id="category-form"
      title={category ? "Editar categoria" : "Nova categoria"}
      footer={
        <Button type="submit" form="category-form-fields" loading={saving} disabled={!draft.name || !!problem}>
          Salvar categoria
        </Button>
      }
    >
      <form id="category-form-fields" onSubmit={save}>
        <Input
          id="category-name"
          label="Nome"
          placeholder="ex.: Sleeveless"
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={problem ?? undefined}
        />
        <Select
          label="Dentro de"
          placeholder="Nenhuma (pasta principal)"
          options={categoryOptions(categories.filter((c) => !branch.has(c.id)), categories)}
          value={parent}
          onChange={(value) => setParent(typeof value === "string" ? value : null)}
          appendTo="body"
        />
      </form>
    </Modal>
  );
}

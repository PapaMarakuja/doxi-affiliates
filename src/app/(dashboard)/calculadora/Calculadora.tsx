"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faScroll, faShirt, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import { Button } from "@/src/components/ui/Button";
import { MODAL_EXIT_MS } from "@/src/components/ui/Modal";
import { SegmentedControl } from "@/src/components/ui/SegmentedControl";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { usePresence } from "@/src/hooks/usePresence";
import { useToast } from "@/src/contexts/ToastContext";
import { useConfirmDialog } from "@/src/contexts/ConfirmDialogContext";
import type { PricingFabric, PricingPieceWithFabrics } from "@/src/types/pricing";
import { getErrorMessage } from "@/src/lib/utils";
import { fromRow, newPiece, snapshot, toBody, type PieceDraft } from "./drafts";
import { FabricFormModal } from "./FabricFormModal";
import { FabricLibrary } from "./FabricLibrary";
import { PieceEditor } from "./PieceEditor";
import { PieceList } from "./PieceList";
import { CALC_PATHS, parseCalcPath, piecePath, type CalcTab } from "./paths";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const result: { data?: T; error?: string } = await res.json();
  if (!res.ok) throw new Error(result.error);
  return result.data as T;
}

const byName = (a: PricingFabric, b: PricingFabric) => a.name.localeCompare(b.name, "pt-BR");

/** Muda a URL sem ir ao servidor (o Next sincroniza o usePathname): a troca é na hora e o voltar funciona. */
function goTo(path: string) {
  window.history.pushState(null, "", path);
  window.scrollTo({ top: 0, behavior: "instant" });
}

export function Calculadora() {
  const { tab, pieceId } = parseCalcPath(usePathname());
  const [pieces, setPieces] = useState<PieceDraft[]>([]);
  const [fabrics, setFabrics] = useState<PricingFabric[]>([]);
  /** fabric null = tecido novo. */
  const [fabricModal, setFabricModal] = useState<{ open: boolean; fabric: PricingFabric | null }>({ open: false, fabric: null });
  const { mounted: fabricModalMounted } = usePresence(fabricModal.open, MODAL_EXIT_MS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedSnapshots, setSavedSnapshots] = useState<Record<string, string>>({});
  const { addToast } = useToast();
  const confirm = useConfirmDialog();

  const piece = pieces.find((p) => p.id === pieceId);
  const isDirty = (p: PieceDraft) => savedSnapshots[p.id] !== snapshot(p);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [rows, library] = await Promise.all([
          request<PricingPieceWithFabrics[]>("/api/admin/pricing-pieces"),
          request<PricingFabric[]>("/api/admin/pricing-fabrics"),
        ]);
        if (cancelled) return;
        const loaded = rows.map(fromRow);
        setPieces(loaded);
        setFabrics(library.sort(byName));
        setSavedSnapshots(Object.fromEntries(loaded.map((p) => [p.id, snapshot(p)])));
        // Link de roupa excluída ou nunca salva: fica na lista
        const { pieceId: linkedId } = parseCalcPath(window.location.pathname);
        if (linkedId && !loaded.some((p) => p.id === linkedId)) window.history.replaceState(null, "", CALC_PATHS.roupas);
      } catch (err) {
        if (!cancelled) setLoadError(getErrorMessage(err, "Erro ao carregar a calculadora"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const openFabricModal = (fabric: PricingFabric | null) => setFabricModal({ open: true, fabric });

  const addPiece = (created: PieceDraft) => {
    setPieces((prev) => [...prev, created]);
    goTo(piecePath(created.id));
  };
  const updatePiece = (id: string, patch: Partial<PieceDraft>) =>
    setPieces((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const savePiece = async (target: PieceDraft) => {
    setSaving(true);
    try {
      await request("/api/admin/pricing-pieces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toBody(target)),
      });
      setSavedSnapshots((prev) => ({ ...prev, [target.id]: snapshot(target) }));
      addToast({ message: `${target.name.trim()} salva.`, type: "success" });
    } catch (err) {
      addToast({ message: getErrorMessage(err, "Erro ao salvar a roupa"), type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const deletePiece = async (target: PieceDraft) => {
    if (target.id in savedSnapshots) {
      const confirmed = await confirm({
        title: "Excluir roupa",
        message: `Excluir "${target.name.trim() || "Roupa sem nome"}"? Os tecidos continuam cadastrados. Isso não pode ser desfeito.`,
        confirmText: "Excluir",
        cancelText: "Cancelar",
        type: "danger",
      });
      if (!confirmed) return;
      try {
        await request(`/api/admin/pricing-pieces/${target.id}`, { method: "DELETE" });
      } catch (err) {
        addToast({ message: getErrorMessage(err, "Erro ao excluir a roupa"), type: "error" });
        return;
      }
    }
    setPieces((prev) => prev.filter((p) => p.id !== target.id));
    window.history.replaceState(null, "", CALC_PATHS.roupas);
  };

  const onFabricSaved = (saved: PricingFabric) => {
    setFabrics((prev) => [...prev.filter((f) => f.id !== saved.id), saved].sort(byName));
    // Cadastrado de dentro de uma roupa: já entra marcado nela
    if (piece && !fabricModal.fabric) updatePiece(piece.id, { links: [...piece.links, { fabricId: saved.id, meters: "" }] });
  };

  const deleteFabric = async (fabric: PricingFabric) => {
    const confirmed = await confirm({
      title: "Excluir tecido",
      message: `Excluir "${fabric.name}"? Isso não pode ser desfeito.`,
      confirmText: "Excluir",
      cancelText: "Cancelar",
      type: "danger",
    });
    if (!confirmed) return;
    try {
      await request(`/api/admin/pricing-fabrics/${fabric.id}`, { method: "DELETE" });
      setFabrics((prev) => prev.filter((f) => f.id !== fabric.id));
    } catch (err) {
      addToast({ message: getErrorMessage(err, "Erro ao excluir o tecido"), type: "error" });
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton height="64px" />
        <Skeleton height="48px" />
        <Skeleton height="220px" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="callout callout--danger" role="alert">
        <FontAwesomeIcon icon={faTriangleExclamation} />
        <p>Não deu pra carregar a calculadora: {loadError}. Recarregue a página pra tentar de novo.</p>
      </div>
    );
  }

  return (
    <>
      {piece ? (
        <PieceEditor
          key={piece.id}
          piece={piece}
          fabrics={fabrics}
          collections={[...new Set(pieces.map((p) => p.collection.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"))}
          dirty={isDirty(piece)}
          saving={saving}
          onChange={(patch) => updatePiece(piece.id, patch)}
          onBack={() => goTo(CALC_PATHS.roupas)}
          onSave={() => savePiece(piece)}
          onDuplicate={() => addPiece({ ...piece, id: crypto.randomUUID(), name: `${piece.name.trim() || "Roupa"} (cópia)`, testPrice: "" })}
          onDelete={() => deletePiece(piece)}
          onNewFabric={() => openFabricModal(null)}
        />
      ) : (
        <div className="view-enter flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="page-title">Calculadora de preços</h2>
              <p className="page-subtitle">Cadastre os tecidos uma vez e marque quais cada roupa usa.</p>
            </div>
            <Button
              size="sm"
              className="w-auto"
              onClick={() => (tab === "roupas" ? addPiece(newPiece(pieces.at(-1))) : openFabricModal(null))}
            >
              <FontAwesomeIcon icon={faPlus} />
              {tab === "roupas" ? "Nova roupa" : "Novo tecido"}
            </Button>
          </div>
          <div className="w-full sm:max-w-sm">
            <SegmentedControl<CalcTab>
              options={[
                { value: "roupas", label: `Roupas (${pieces.length})`, icon: faShirt },
                { value: "tecidos", label: `Tecidos (${fabrics.length})`, icon: faScroll },
              ]}
              value={tab}
              onChange={(next) => goTo(CALC_PATHS[next])}
            />
          </div>
          <div key={tab} className="view-enter">
            {tab === "roupas" ? (
              <PieceList pieces={pieces} fabrics={fabrics} isDirty={isDirty} onOpen={(id) => goTo(piecePath(id))} />
            ) : (
              <FabricLibrary fabrics={fabrics} pieces={pieces} onEdit={openFabricModal} onDelete={deleteFabric} onOpenPiece={(id) => goTo(piecePath(id))} />
            )}
          </div>
        </div>
      )}
      {fabricModalMounted && (
        <FabricFormModal
          isOpen={fabricModal.open}
          fabric={fabricModal.fabric}
          onClose={() => setFabricModal((prev) => ({ ...prev, open: false }))}
          onSaved={onFabricSaved}
        />
      )}
    </>
  );
}

"use client";

import React, { startTransition, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDownload, faFolderPlus, faGrip, faList, faPlus, faScroll, faSearch, faShirt, faTriangleExclamation, faXmark } from "@fortawesome/free-solid-svg-icons";
import { ActionButton } from "@/src/components/ui/ActionButton";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { MODAL_EXIT_MS } from "@/src/components/ui/Modal";
import { SegmentedControl } from "@/src/components/ui/SegmentedControl";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { usePresence } from "@/src/hooks/usePresence";
import { useToast } from "@/src/contexts/ToastContext";
import { useConfirmDialog } from "@/src/contexts/ConfirmDialogContext";
import type { PricingCategory, PricingFabric, PricingPieceWithFabrics, SavePricingCategoryBody, StoreProduct } from "@/src/types/pricing";
import { categoryBranch, categoryTrail, getErrorMessage, resolveCategoryPath, slugify } from "@/src/lib/utils";
import { CategoryFormModal } from "./CategoryFormModal";
import { fieldText, fromRow, newPiece, snapshot, toBody, type PieceDraft } from "./drafts";
import { FabricFormModal } from "./FabricFormModal";
import { FabricLibrary } from "./FabricLibrary";
import { ImportProducts } from "./ImportProducts";
import { PieceEditor } from "./PieceEditor";
import { PieceList } from "./PieceList";
import { CALC_PATHS, folderPath, HIDDEN_PARAM, OPEN_PARAM, openFoldersParam, parseCalcPath, parseOpenFolders, piecePath, SEARCH_PARAM, VIEW_PARAM, type CalcTab, type PieceView } from "./paths";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const result: { data?: T; error?: string } = await res.json();
  if (!res.ok) throw new Error(result.error);
  return result.data as T;
}

const postJson = <T,>(url: string, body: unknown) =>
  request<T>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

const loadStoreProducts = () => request<StoreProduct[]>("/api/admin/nuvemshop-products");

const byName = (a: PricingFabric, b: PricingFabric) => a.name.localeCompare(b.name, "pt-BR");

const readParam = (name: string) => new URLSearchParams(window.location.search).get(name) ?? "";

/** O endereço com a visão atual (cards ou lista), que vale pra calculadora toda, a busca e as pastas abertas. */
const buildUrl = (path: string, search = "", open = "") => {
  const query = new URLSearchParams();
  const view = readParam(VIEW_PARAM);
  if (view) query.set(VIEW_PARAM, view);
  if (search) query.set(SEARCH_PARAM, search);
  if (open) query.set(OPEN_PARAM, open);
  return query.size ? `${path}?${query}` : path;
};

/** Mudam a URL sem ir ao servidor (o Next sincroniza o usePathname): a troca é na hora e o voltar funciona. */
const pushUrl = (url: string) => window.history.pushState(null, "", url);
const replaceUrl = (url: string) => window.history.replaceState(null, "", url);

/** Liga ou tira (null) um parâmetro da URL. */
function setParam(name: string, value: string | null) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set(name, value);
  else url.searchParams.delete(name);
  replaceUrl(url.pathname + url.search);
}

export function Calculadora() {
  const { screen, pieceId, folder: folderSlugs } = parseCalcPath(usePathname());
  const params = useSearchParams();
  const view: PieceView = params.get(VIEW_PARAM) === "lista" ? "lista" : "cards";
  /** Fica aqui e não só na URL: o Next atualiza os params depois, e o campo perderia letras. */
  const [search, setSearch] = useState(params.get(SEARCH_PARAM) ?? "");
  const [pieces, setPieces] = useState<PieceDraft[]>([]);
  const [fabrics, setFabrics] = useState<PricingFabric[]>([]);
  const [categories, setCategories] = useState<PricingCategory[]>([]);
  /** category null = categoria nova. */
  const [categoryModal, setCategoryModal] = useState<{ open: boolean; category: PricingCategory | null }>({ open: false, category: null });
  const { mounted: categoryModalMounted } = usePresence(categoryModal.open, MODAL_EXIT_MS);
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
  const trail = resolveCategoryPath(categories, folderSlugs) ?? [];
  const folderId = trail.at(-1)?.id ?? null;
  const openFolders = parseOpenFolders(params.get(OPEN_PARAM) ?? "").flatMap((slugs) => resolveCategoryPath(categories, slugs) ?? []);
  const openIds = new Set([...trail, ...openFolders].map((c) => c.id));
  const pathOf = (id: string | null) => folderPath(categoryTrail(categories, id));
  /** Trocar de lugar limpa a busca, a não ser que `keptSearch` diga o contrário. As pastas abertas continuam abertas. */
  const goTo = (path: string, keptSearch = "") => {
    setSearch(keptSearch);
    pushUrl(buildUrl(path, keptSearch, openFoldersParam(categories, openIds, path)));
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  /** Abre ou fecha no lugar. O endereço é o da última pasta aberta; ao fechar, volta pra de cima. */
  const toggleFolder = (folder: PricingCategory) => {
    const closing = openIds.has(folder.id);
    const branch = categoryBranch(categories, folder.id);
    const next = new Set(closing ? [...openIds].filter((id) => !branch.has(id)) : [...openIds, folder.id]);
    const afterClosing = folderId && branch.has(folderId) ? folder.parent_id : folderId;
    const path = pathOf(closing ? afterClosing : folder.id);
    pushUrl(buildUrl(path, "", openFoldersParam(categories, next, path)));
  };
  /** Criar, renomear, mover ou excluir muda os endereços: refaz a URL junto, sem fechar o que está aberto. */
  const applyCategories = (next: PricingCategory[], selectedId: string | null, open: Set<string>) =>
    startTransition(() => {
      setCategories(next);
      const path = folderPath(categoryTrail(next, selectedId));
      replaceUrl(buildUrl(path, search.trim(), openFoldersParam(next, open, path)));
    });
  const changeSearch = (value: string) => {
    setSearch(value);
    setParam(SEARCH_PARAM, value.trim() || null);
  };
  const isDirty = (p: PieceDraft) => savedSnapshots[p.id] !== snapshot(p);

  // Voltar e avançar do navegador trazem a busca que estava naquele endereço
  useEffect(() => {
    const syncSearch = () => setSearch(readParam(SEARCH_PARAM));
    window.addEventListener("popstate", syncSearch);
    return () => window.removeEventListener("popstate", syncSearch);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [rows, library, folders] = await Promise.all([
          request<PricingPieceWithFabrics[]>("/api/admin/pricing-pieces"),
          request<PricingFabric[]>("/api/admin/pricing-fabrics"),
          request<PricingCategory[]>("/api/admin/pricing-categories"),
        ]);
        if (cancelled) return;
        const loaded = rows.map(fromRow);
        setPieces(loaded);
        setFabrics(library.sort(byName));
        setCategories(folders);
        setSavedSnapshots(Object.fromEntries(loaded.map((p) => [p.id, snapshot(p)])));
        // Link de roupa ou pasta que não existe mais: fica na lista
        const linked = parseCalcPath(window.location.pathname);
        const missingPiece = linked.pieceId && !loaded.some((p) => p.id === linked.pieceId);
        if (missingPiece || !resolveCategoryPath(folders, linked.folder)) {
          setSearch("");
          replaceUrl(buildUrl(CALC_PATHS.roupas));
        }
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
      await postJson("/api/admin/pricing-pieces", toBody(target));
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
    setSearch("");
    const path = pathOf(target.categoryId);
    replaceUrl(buildUrl(path, "", openFoldersParam(categories, openIds, path)));
  };

  const postCategory = (category: SavePricingCategoryBody) => postJson<PricingCategory>("/api/admin/pricing-categories", category);

  const saveCategory = async (category: SavePricingCategoryBody) => {
    const saved = await postCategory(category);
    const next = [...categories.filter((c) => c.id !== saved.id), saved];
    // Abre a pasta onde ela ficou, pra aparecer na árvore
    applyCategories(next, folderId, new Set([...openIds, ...categoryTrail(next, saved.parent_id).map((c) => c.id)]));
    return saved;
  };

  const deleteCategory = async (category: PricingCategory) => {
    const confirmed = await confirm({
      title: "Excluir categoria",
      message: `Excluir a pasta "${category.name}"? Ela está vazia, nenhuma roupa é apagada.`,
      confirmText: "Excluir",
      cancelText: "Cancelar",
      type: "danger",
    });
    if (!confirmed) return;
    try {
      await request(`/api/admin/pricing-categories/${category.id}`, { method: "DELETE" });
      applyCategories(
        categories.filter((c) => c.id !== category.id),
        folderId === category.id ? category.parent_id : folderId,
        openIds,
      );
    } catch (err) {
      addToast({ message: getErrorMessage(err, "Erro ao excluir a categoria"), type: "error" });
    }
  };

  /** Uma por vez: se falhar no meio, as que já entraram ficam e as outras continuam na tela de importar. */
  const importProducts = async (products: StoreProduct[]) => {
    const known = [...categories];
    const base = pieces.at(-1);
    let done = 0;
    try {
      for (const product of products) {
        let parentId: string | null = null;
        for (const name of product.category_path) {
          const currentParent: string | null = parentId;
          let folder: PricingCategory | undefined = known.find((c) => c.parent_id === currentParent && slugify(c.name) === slugify(name));
          if (!folder) {
            const created = await postCategory({ id: crypto.randomUUID(), parent_id: currentParent, name });
            setCategories((prev) => [...prev, created]);
            known.push(created);
            folder = created;
          }
          parentId = folder.id;
        }
        const created: PieceDraft = {
          ...newPiece(base, parentId),
          name: product.name.slice(0, 120),
          collection: "",
          salePrice: fieldText(product.price),
          storeIds: [product.id],
        };
        await postJson("/api/admin/pricing-pieces", toBody(created));
        setPieces((prev) => [...prev, created]);
        setSavedSnapshots((prev) => ({ ...prev, [created.id]: snapshot(created) }));
        done += 1;
      }
      addToast({ message: done === 1 ? "1 roupa importada." : `${done} roupas importadas.`, type: "success" });
      goTo(CALC_PATHS.roupas);
    } catch (err) {
      addToast({ message: `${done} de ${products.length} importadas. ${getErrorMessage(err, "Erro ao importar")}`, type: "error" });
    }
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

  if (screen === "importar") {
    return (
      <ImportProducts
        registeredIds={new Set(pieces.flatMap((p) => p.storeIds))}
        showHidden={params.get(HIDDEN_PARAM) === "ocultos"}
        onShowHidden={(show) => setParam(HIDDEN_PARAM, show ? "ocultos" : null)}
        loadProducts={loadStoreProducts}
        onImport={importProducts}
        onBack={() => goTo(CALC_PATHS.roupas)}
      />
    );
  }
  const tab: CalcTab = screen;

  return (
    <>
      {piece ? (
        <PieceEditor
          key={piece.id}
          piece={piece}
          fabrics={fabrics}
          categories={categories}
          collections={[...new Set(pieces.map((p) => p.collection.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"))}
          dirty={isDirty(piece)}
          saving={saving}
          onChange={(patch) => updatePiece(piece.id, patch)}
          onBack={() => (search ? goTo(CALC_PATHS.roupas, search) : goTo(pathOf(piece.categoryId)))}
          onSave={() => savePiece(piece)}
          onDuplicate={() => addPiece({ ...piece, id: crypto.randomUUID(), storeIds: [], name: `${piece.name.trim() || "Roupa"} (cópia)` })}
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
            <div className="flex flex-wrap gap-2">
              {tab === "roupas" && (
                <>
                  <Button variant="transparent" outline size="sm" className="w-auto" onClick={() => goTo(CALC_PATHS.importar)}>
                    <FontAwesomeIcon icon={faDownload} />
                    Importar da Nuvemshop
                  </Button>
                  <Button variant="transparent" outline size="sm" className="w-auto" onClick={() => setCategoryModal({ open: true, category: null })}>
                    <FontAwesomeIcon icon={faFolderPlus} />
                    Nova categoria
                  </Button>
                </>
              )}
              <Button
                size="sm"
                className="w-auto"
                onClick={() => (tab === "roupas" ? addPiece(newPiece(pieces.at(-1), folderId)) : openFabricModal(null))}
              >
                <FontAwesomeIcon icon={faPlus} />
                {tab === "roupas" ? "Nova roupa" : "Novo tecido"}
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap justify-between gap-3">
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
            {tab === "roupas" && (
              <SegmentedControl<PieceView>
                options={[
                  { value: "cards", label: "Cards", icon: faGrip },
                  { value: "lista", label: "Lista", icon: faList },
                ]}
                value={view}
                onChange={(next) => setParam(VIEW_PARAM, next === "lista" ? next : null)}
              />
            )}
          </div>
          {tab === "roupas" && (
            <div className="w-full sm:max-w-sm [&_.input-field-container]:mb-0">
              <Input
                id="calc-search"
                type="text"
                aria-label="Pesquisar roupa"
                placeholder="Pesquisar por nome, pasta, coleção ou tecido"
                autoComplete="off"
                value={search}
                onChange={(e) => changeSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && changeSearch("")}
                icon={<FontAwesomeIcon icon={faSearch} />}
                suffix={search && <ActionButton icon={faXmark} label="Limpar a pesquisa" onClick={() => changeSearch("")} />}
              />
            </div>
          )}
          <div key={tab === "roupas" ? `${search.trim() ? "busca" : "pastas"}-${view}` : tab} className="view-enter">
            {tab === "roupas" ? (
              <PieceList
                pieces={pieces}
                categories={categories}
                fabrics={fabrics}
                selectedId={folderId}
                openIds={openIds}
                search={search.trim()}
                view={view}
                isDirty={isDirty}
                onOpen={(id) => goTo(piecePath(id), search.trim())}
                onToggleFolder={toggleFolder}
                onRevealFolder={(folder) => goTo(pathOf(folder.id))}
                onEditFolder={(category) => setCategoryModal({ open: true, category })}
                onDeleteFolder={deleteCategory}
              />
            ) : (
              <FabricLibrary fabrics={fabrics} pieces={pieces} onEdit={openFabricModal} onDelete={deleteFabric} onOpenPiece={(id) => goTo(piecePath(id))} />
            )}
          </div>
        </div>
      )}
      {categoryModalMounted && (
        <CategoryFormModal
          isOpen={categoryModal.open}
          category={categoryModal.category}
          parentId={folderId}
          categories={categories}
          onClose={() => setCategoryModal((prev) => ({ ...prev, open: false }))}
          onSave={saveCategory}
        />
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

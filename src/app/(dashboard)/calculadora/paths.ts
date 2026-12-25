import type { PricingCategory } from "@/src/types/pricing";
import { categoryTrail, slugify, UUID_RE } from "@/src/lib/utils";

export type CalcTab = "roupas" | "tecidos";
export type CalcScreen = CalcTab | "importar";
export type PieceView = "cards" | "lista";

export const CALC_PATHS: Record<CalcScreen, string> = {
  roupas: "/calculadora/roupas",
  tecidos: "/calculadora/tecidos",
  importar: "/calculadora/importar",
};

/** Parâmetros da URL: ?ver=lista (senão cards), ?busca=pijama, ?abertas=<pastas abertas além da que está no endereço> e, em importar, ?produtos=ocultos (senão os à venda). */
export const VIEW_PARAM = "ver";
export const SEARCH_PARAM = "busca";
export const OPEN_PARAM = "abertas";
export const HIDDEN_PARAM = "produtos";

export const piecePath = (id: string) => `${CALC_PATHS.roupas}/${id}`;
export const folderPath = (trail: PricingCategory[]) => [CALC_PATHS.roupas, ...trail.map((c) => slugify(c.name))].join("/");

/** Pastas abertas → "colecoes_para-dachs.camisa": só as mais de dentro, e sem as que o endereço já abre. */
export const openFoldersParam = (categories: PricingCategory[], openIds: Set<string>, path: string) =>
  categories
    .filter((c) => openIds.has(c.id))
    .map((c) => folderPath(categoryTrail(categories, c.id)))
    .filter((own, _, all) => !`${path}/`.startsWith(`${own}/`) && !all.some((other) => other.startsWith(`${own}/`)))
    .map((own) => own.slice(CALC_PATHS.roupas.length + 1).replaceAll("/", "."))
    .join("_");

/** O contrário de `openFoldersParam`: o caminho (slugs) de cada pasta aberta. */
export const parseOpenFolders = (param: string) => param.split("_").map((path) => path.split("."));

/** /calculadora/roupas/<id da roupa> ou /calculadora/roupas/<pasta>/<subpasta> → tela, roupa aberta e pastas. */
export function parseCalcPath(pathname: string): { screen: CalcScreen; pieceId: string | undefined; folder: string[] } {
  const [section, ...rest] = pathname.split("/").filter(Boolean).slice(1);
  if (section === "tecidos" || section === "importar") return { screen: section, pieceId: undefined, folder: [] };
  return UUID_RE.test(rest[0] ?? "") ? { screen: "roupas", pieceId: rest[0], folder: [] } : { screen: "roupas", pieceId: undefined, folder: rest };
}

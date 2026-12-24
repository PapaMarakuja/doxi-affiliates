export type CalcTab = "roupas" | "tecidos";

export const CALC_PATHS: Record<CalcTab, string> = {
  roupas: "/calculadora/roupas",
  tecidos: "/calculadora/tecidos",
};

export const piecePath = (id: string) => `${CALC_PATHS.roupas}/${id}`;

/** /calculadora/roupas/<id> → aba e roupa aberta. */
export function parseCalcPath(pathname: string): { tab: CalcTab; pieceId: string | undefined } {
  const [section, pieceId] = pathname.split("/").slice(2);
  return section === "tecidos" ? { tab: "tecidos", pieceId: undefined } : { tab: "roupas", pieceId };
}

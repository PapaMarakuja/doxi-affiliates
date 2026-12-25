import { redirect } from "next/navigation";
import { CALC_PATHS } from "../paths";

/** Só valida a URL. A tela fica no layout, pra não perder o que ainda não foi salvo ao trocar de endereço. */
export default async function CalculadoraPage({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug = [] } = await params;
  const [section] = slug;
  const valid = section === "roupas" || ((section === "tecidos" || section === "importar") && slug.length === 1);
  if (!valid) redirect(CALC_PATHS.roupas);

  return null;
}

import { getAuthenticatedAdmin } from "@/src/lib/auth/session";

/** Validações das rotas da calculadora de preços. */
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const validNumber = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e8;

export async function requireAdmin(): Promise<Response | null> {
  const { data: admin, error } = await getAuthenticatedAdmin();
  if (admin && !error) return null;
  const status = error === "Forbidden: admin access required" ? 403 : 401;
  return Response.json({ error: error ?? "Unauthorized" }, { status });
}

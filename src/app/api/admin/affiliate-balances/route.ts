import { getAuthenticatedAdmin } from "@/src/lib/auth/session";
import { CommissionRepository } from "@/src/repositories/commission.repository";

/** GET /api/admin/affiliate-balances: quanto cada afiliado ganhou, já recebeu e ainda tem a receber. */
export async function GET() {
  const { data: admin, error: adminError } = await getAuthenticatedAdmin();
  if (adminError || !admin) {
    const status = adminError === "Forbidden: admin access required" ? 403 : 401;
    return Response.json({ error: adminError ?? "Unauthorized" }, { status });
  }

  try {
    const balances = await new CommissionRepository().getBalances();
    return Response.json({ data: balances.sort((a, b) => b.pending - a.pending || b.paid - a.paid) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro interno do servidor";
    return Response.json({ error: message }, { status: 500 });
  }
}

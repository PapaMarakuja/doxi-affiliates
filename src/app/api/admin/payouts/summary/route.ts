import { getAuthenticatedAdmin } from "@/src/lib/auth/session";
import { PayoutRepository } from "@/src/repositories/payout.repository";

export async function GET() {
  const { data: admin, error: adminError } = await getAuthenticatedAdmin();
  if (adminError || !admin) {
    const status = adminError === "Forbidden: admin access required" ? 403 : 401;
    return Response.json({ error: adminError ?? "Unauthorized" }, { status });
  }

  try {
    return Response.json({ data: await new PayoutRepository().getPayoutSummary() });
  } catch (error) {
    console.error("GET /api/admin/payouts/summary error:", error);
    return Response.json({ error: "Erro interno do servidor" }, { status: 500 });
  }
}

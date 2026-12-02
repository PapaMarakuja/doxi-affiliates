import { NextRequest } from "next/server";
import { getAuthenticatedAdmin } from "@/src/lib/auth/session";
import { getErrorMessage } from "@/src/lib/utils";
import { PricingRepository } from "@/src/repositories/pricing.repository";

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data: admin, error } = await getAuthenticatedAdmin();
  if (error || !admin) {
    const status = error === "Forbidden: admin access required" ? 403 : 401;
    return Response.json({ error: error ?? "Unauthorized" }, { status });
  }

  try {
    await new PricingRepository().deletePiece(id);
    return Response.json({ data: { id } });
  } catch (err) {
    console.error(`DELETE /api/admin/pricing-pieces/${id} error:`, err);
    return Response.json({ error: getErrorMessage(err, "Erro ao excluir a peça") }, { status: 500 });
  }
}

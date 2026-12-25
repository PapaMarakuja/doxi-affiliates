import { NextRequest } from "next/server";
import { getErrorMessage } from "@/src/lib/utils";
import { requireAdmin } from "@/src/lib/pricingApi";
import { PricingRepository } from "@/src/repositories/pricing.repository";

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;
  try {
    await new PricingRepository().deleteCategory(id);
    return Response.json({ data: { id } });
  } catch (err) {
    console.error(`DELETE /api/admin/pricing-categories/${id} error:`, err);
    return Response.json({ error: getErrorMessage(err, "Erro ao excluir a categoria") }, { status: 500 });
  }
}

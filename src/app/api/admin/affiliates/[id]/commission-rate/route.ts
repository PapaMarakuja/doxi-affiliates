import type { NextRequest } from "next/server";
import { getAuthenticatedAdmin } from "@/src/lib/auth/session";
import { CommissionRepository } from "@/src/repositories/commission.repository";

/** POST: muda a % a partir de um dia. Com `preview`, só devolve o efeito nas vendas já feitas. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { data: admin, error: adminError } = await getAuthenticatedAdmin();
  if (adminError || !admin) {
    const status = adminError === "Forbidden: admin access required" ? 403 : 401;
    return Response.json({ error: adminError ?? "Unauthorized" }, { status });
  }

  try {
    const { id } = await params;
    const { rate, starts_on, preview } = await request.json();
    if (typeof rate !== "number" || typeof starts_on !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(starts_on)) {
      return Response.json({ error: "Informe a comissão e a data." }, { status: 400 });
    }
    // Só grava com `preview: false` explícito
    const change = await new CommissionRepository().setRate(id, rate, starts_on, preview !== false);
    return Response.json({ data: change });
  } catch (err) {
    console.error("POST /api/admin/affiliates/[id]/commission-rate error:", err);
    return Response.json({ error: err instanceof Error ? err.message : "Erro interno do servidor" }, { status: 500 });
  }
}

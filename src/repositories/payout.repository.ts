import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import { Payout, PayoutSummary } from "@/src/types/payout";

export class PayoutRepository {
  async getPayouts(filters?: { affiliateId?: string; status?: string }): Promise<Payout[]> {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("payouts")
      .select("*, affiliates(*)")
      .order("created_at", { ascending: false });

    if (filters?.affiliateId) {
      query = query.eq("affiliate_id", filters.affiliateId);
    }
    if (filters?.status) {
      query = query.eq("status", filters.status);
    }

    const { data, error } = await query;
    if (error) return [];
    return (data as Payout[]) ?? [];
  }

  async getPayoutSummary(): Promise<PayoutSummary> {
    const supabase = await createSupabaseServerClient();
    
    // Get all payouts
    const { data: payouts, error: payoutError } = await supabase
      .from("payouts")
      .select("amount, status");

    if (payoutError) throw new Error("Falha ao buscar resumo de pagamentos");

    const totalPaid = (payouts || [])
      .filter(p => p.status === "paid")
      .reduce((sum, p) => sum + Number(p.amount), 0);

    const totalPending = (payouts || [])
      .filter(p => p.status === "pending")
      .reduce((sum, p) => sum + Number(p.amount), 0);

    return {
      total_paid: totalPaid,
      total_pending: totalPending,
    };
  }

  async createPayout(payout: Omit<Payout, "id" | "created_at">): Promise<Payout | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("payouts")
      .insert([payout])
      .select()
      .single();

    if (error) {
      console.error("Error creating payout:", error);
      return null;
    }
    return data as Payout;
  }

  async updatePayoutStatus(id: string, status: Payout["status"]): Promise<Payout | null> {
    const supabase = await createSupabaseServerClient();
    const updates: Partial<Payout> & { paid_at?: string | null } = { status };
    if (status === "paid") {
      updates.paid_at = new Date().toISOString();
    } else if (status === "pending") {
      updates.paid_at = null;
    }

    const { data, error } = await supabase
      .from("payouts")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) return null;
    return data as Payout;
  }

  async deletePayout(id: string): Promise<boolean> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("payouts")
      .delete()
      .eq("id", id);

    return !error;
  }
}

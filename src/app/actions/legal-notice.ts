"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePermission } from "@/lib/auth/guard";

interface ActionResult {
  success: boolean;
  error?: string;
}

export async function getLegalSettings() {
  const profile = await requirePermission("legal:manage");
  const supabase = await createClient();

  const { data } = await supabase
    .from("company_settings")
    .select("legal_advocate_name, legal_advocate_bar_no, legal_registered_address, legal_notice_period_days")
    .eq("company_id", profile.company_id)
    .single();

  return data ?? null;
}

export async function updateLegalSettings(formData: FormData): Promise<ActionResult> {
  const profile = await requirePermission("legal:manage");
  const admin = createAdminClient();

  const updates = {
    legal_advocate_name: (formData.get("legal_advocate_name") as string) || null,
    legal_advocate_bar_no: (formData.get("legal_advocate_bar_no") as string) || null,
    legal_registered_address: (formData.get("legal_registered_address") as string) || null,
    legal_notice_period_days: parseInt(formData.get("legal_notice_period_days") as string) || 15,
    updated_at: new Date().toISOString(),
  };

  const { error } = await admin
    .from("company_settings")
    .update(updates)
    .eq("company_id", profile.company_id);

  if (error) return { success: false, error: error.message };

  revalidatePath("/settings/legal");
  return { success: true };
}

export async function markLegalNoticeSent(invoiceId: string): Promise<ActionResult> {
  const profile = await requirePermission("legal:manage");
  const supabase = await createClient();
  const admin = createAdminClient();

  // Verify invoice belongs to this company
  const { data: invoice } = await supabase
    .from("invoices")
    .select("id, company_id")
    .eq("id", invoiceId)
    .eq("company_id", profile.company_id)
    .single();

  if (!invoice) return { success: false, error: "Invoice not found" };

  const { error } = await admin
    .from("invoices")
    .update({ legal_notice_sent_at: new Date().toISOString() })
    .eq("id", invoiceId)
    .eq("company_id", profile.company_id);

  if (error) return { success: false, error: error.message };

  revalidatePath(`/invoices/${invoiceId}`);
  return { success: true };
}

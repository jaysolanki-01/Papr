"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePermission } from "@/lib/auth/guard";

export interface RecurringItem {
  description: string;
  hsn_sac: string;
  quantity: number;
  unit: string;
  rate: number;
  tax_percent: number;
  is_heading: boolean;
}

export interface CreateRecurringInput {
  title: string;
  client_id: string;
  frequency: "weekly" | "monthly" | "quarterly" | "yearly";
  start_date: string;
  end_date?: string;
  due_days: number;
  is_gst_invoice: boolean;
  is_interstate: boolean;
  place_of_supply?: string;
  payment_terms?: string;
  notes?: string;
  items: RecurringItem[];
}

export async function createRecurringInvoice(
  input: CreateRecurringInput
): Promise<{ error?: string; id?: string }> {
  const profile = await requirePermission("invoices:create");
  const admin = createAdminClient();

  if (!input.client_id || !input.items.length) {
    return { error: "Client and at least one line item are required." };
  }

  const { data, error } = await admin
    .from("recurring_invoices")
    .insert({
      company_id: profile.company_id,
      client_id: input.client_id,
      title: input.title,
      frequency: input.frequency,
      start_date: input.start_date,
      end_date: input.end_date || null,
      next_invoice_date: input.start_date,
      due_days: input.due_days,
      is_gst_invoice: input.is_gst_invoice,
      is_interstate: input.is_interstate,
      place_of_supply: input.place_of_supply || null,
      payment_terms: input.payment_terms || null,
      notes: input.notes || null,
      items: input.items,
      is_active: true,
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (error || !data) return { error: error?.message ?? "Failed to create." };

  revalidatePath("/recurring");
  return { id: data.id };
}

export async function toggleRecurringInvoice(
  id: string,
  isActive: boolean
): Promise<{ error?: string }> {
  const profile = await requirePermission("invoices:create");
  const admin = createAdminClient();

  const { error } = await admin
    .from("recurring_invoices")
    .update({ is_active: isActive })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) return { error: error.message };
  revalidatePath("/recurring");
  return {};
}

export async function deleteRecurringInvoice(
  id: string
): Promise<{ error?: string }> {
  const profile = await requirePermission("invoices:create");
  const admin = createAdminClient();

  const { error } = await admin
    .from("recurring_invoices")
    .delete()
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) return { error: error.message };
  revalidatePath("/recurring");
  return {};
}

export async function getRecurringInvoices() {
  const profile = await requirePermission("invoices:create");
  const admin = createAdminClient();

  const { data, error } = await admin
    .from("recurring_invoices")
    .select("*, client:clients(client_name, company_name)")
    .eq("company_id", profile.company_id)
    .order("created_at", { ascending: false });

  if (error) return [];
  return data ?? [];
}

export async function getClientsForSelect() {
  const profile = await requirePermission("invoices:create");
  const admin = createAdminClient();

  const { data } = await admin
    .from("clients")
    .select("id, client_name, company_name")
    .eq("company_id", profile.company_id)
    .eq("is_archived", false)
    .eq("is_deleted", false)
    .order("client_name");

  return data ?? [];
}

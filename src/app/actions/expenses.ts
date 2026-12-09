"use server";

import { redirect } from "next/navigation";
import { revalidatePath, cacheTag, cacheLife, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getAuthenticatedProfile,
  requirePermission,
} from "@/lib/auth/guard";
import { rupeesToPaise } from "@/lib/calculations/money";
import type { Expense } from "@/types";

async function fetchExpensesList(companyId: string): Promise<Expense[]> {
  "use cache";
  cacheTag(`expenses:${companyId}`);
  cacheLife("minutes");
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("expenses")
    .select("*")
    .eq("company_id", companyId)
    .eq("is_archived", false)
    .order("expense_date", { ascending: false });
  if (error) throw new Error("Failed to load expenses");
  return (data ?? []) as Expense[];
}

export async function getExpenses(): Promise<Expense[]> {
  const profile = await getAuthenticatedProfile();
  return fetchExpensesList(profile.company_id);
}

export async function getExpense(id: string): Promise<Expense> {
  const profile = await getAuthenticatedProfile();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("expenses")
    .select("*")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (error || !data) {
    redirect("/expenses");
  }

  return data as Expense;
}

export async function createExpense(
  formData: FormData
): Promise<{ error?: string; id?: string }> {
  const profile = await requirePermission("expenses:manage");
  const admin = createAdminClient();

  const amountRupees = Number(formData.get("amount")) || 0;
  const gstAmountRupees = Number(formData.get("gst_amount")) || 0;

  if (amountRupees <= 0) {
    return { error: "Expense amount must be greater than zero." };
  }

  const name = (formData.get("expense_name") as string)?.trim();
  if (!name) {
    return { error: "Expense name is required." };
  }

  const { data, error } = await admin
    .from("expenses")
    .insert({
      company_id: profile.company_id,
      expense_name: name,
      category: (formData.get("category") as string) || null,
      vendor: (formData.get("vendor") as string)?.trim() || null,
      expense_date:
        (formData.get("expense_date") as string) ||
        new Date().toISOString().slice(0, 10),
      amount_paise: rupeesToPaise(amountRupees),
      gst_amount_paise: rupeesToPaise(gstAmountRupees),
      payment_method: (formData.get("payment_method") as string) || null,
      notes: (formData.get("notes") as string)?.trim() || null,
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Failed to create expense." };
  }

  revalidatePath("/expenses");
  updateTag(`expenses:${profile.company_id}`);
  return { id: data.id };
}

export async function updateExpense(
  id: string,
  formData: FormData
): Promise<{ error?: string }> {
  const profile = await requirePermission("expenses:manage");
  const supabase = await createClient();
  const admin = createAdminClient();

  const { data: existing } = await supabase
    .from("expenses")
    .select("company_id")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (!existing) {
    return { error: "Expense not found." };
  }

  const amountRupees = Number(formData.get("amount")) || 0;
  const gstAmountRupees = Number(formData.get("gst_amount")) || 0;

  if (amountRupees <= 0) {
    return { error: "Expense amount must be greater than zero." };
  }

  const { error } = await admin
    .from("expenses")
    .update({
      expense_name: (formData.get("expense_name") as string)?.trim(),
      category: (formData.get("category") as string) || null,
      vendor: (formData.get("vendor") as string)?.trim() || null,
      expense_date: (formData.get("expense_date") as string),
      amount_paise: rupeesToPaise(amountRupees),
      gst_amount_paise: rupeesToPaise(gstAmountRupees),
      payment_method: (formData.get("payment_method") as string) || null,
      notes: (formData.get("notes") as string)?.trim() || null,
    })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/expenses");
  revalidatePath(`/expenses/${id}`);
  updateTag(`expenses:${profile.company_id}`);
  return {};
}

export async function toggleExpenseArchive(
  id: string
): Promise<{ error?: string }> {
  const profile = await requirePermission("expenses:manage");
  const supabase = await createClient();
  const admin = createAdminClient();

  const { data: expense } = await supabase
    .from("expenses")
    .select("is_archived, company_id")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (!expense) {
    return { error: "Expense not found." };
  }

  const { error } = await admin
    .from("expenses")
    .update({ is_archived: !expense.is_archived })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/expenses");
  updateTag(`expenses:${profile.company_id}`);
  return {};
}

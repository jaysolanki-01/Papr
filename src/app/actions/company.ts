"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePermission } from "@/lib/auth/guard";
import type { Company, CompanySettings } from "@/types";
import type { SmtpConfig } from "@/lib/email/transporter";

interface ActionResult {
  success: boolean;
  error?: string;
}

export async function getCompanyWithSettings(): Promise<{
  company: Company | null;
  settings: CompanySettings | null;
}> {
  const profile = await requirePermission("settings:company");
  const supabase = await createClient();

  const [companyResult, settingsResult] = await Promise.all([
    supabase
      .from("companies")
      .select("*")
      .eq("id", profile.company_id)
      .single(),
    supabase
      .from("company_settings")
      .select("*")
      .eq("company_id", profile.company_id)
      .single(),
  ]);

  return {
    company: companyResult.data as Company | null,
    settings: settingsResult.data as CompanySettings | null,
  };
}

export async function updateCompanyDetails(
  formData: FormData
): Promise<ActionResult> {
  const profile = await requirePermission("settings:company");
  const admin = createAdminClient();

  const updates = {
    name: formData.get("name") as string,
    email: formData.get("email") as string | null,
    phone: formData.get("phone") as string | null,
    website: formData.get("website") as string | null,
    address_line1: formData.get("address_line1") as string | null,
    address_line2: formData.get("address_line2") as string | null,
    city: formData.get("city") as string | null,
    state: formData.get("state") as string | null,
    state_code: formData.get("state_code") as string | null,
    pincode: formData.get("pincode") as string | null,
    gstin: formData.get("gstin") as string | null,
    pan: formData.get("pan") as string | null,
  };

  if (!updates.name) {
    return { success: false, error: "Company name is required." };
  }

  const { error } = await admin
    .from("companies")
    .update(updates)
    .eq("id", profile.company_id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/settings/company");
  return { success: true };
}

export async function updateCompanySettings(
  formData: FormData
): Promise<ActionResult> {
  const profile = await requirePermission("settings:company");
  const admin = createAdminClient();

  const updates = {
    invoice_prefix: formData.get("invoice_prefix") as string,
    proposal_prefix: formData.get("proposal_prefix") as string,
    default_payment_terms: formData.get("default_payment_terms") as string | null,
    default_invoice_notes: formData.get("default_invoice_notes") as string | null,
    default_proposal_terms: formData.get("default_proposal_terms") as string | null,
    bank_name: formData.get("bank_name") as string | null,
    bank_account_name: formData.get("bank_account_name") as string | null,
    bank_account_number: formData.get("bank_account_number") as string | null,
    bank_ifsc: formData.get("bank_ifsc") as string | null,
    bank_branch: formData.get("bank_branch") as string | null,
    bank_upi_id: formData.get("bank_upi_id") as string | null,
    authorized_signatory_name:
      formData.get("authorized_signatory_name") as string | null,
    authorized_signatory_title:
      formData.get("authorized_signatory_title") as string | null,
  };

  if (!updates.invoice_prefix || !updates.proposal_prefix) {
    return {
      success: false,
      error: "Invoice prefix and proposal prefix are required.",
    };
  }

  const { error } = await admin
    .from("company_settings")
    .update(updates)
    .eq("company_id", profile.company_id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/settings/company");
  return { success: true };
}

export async function getIntegrationSettings(): Promise<{
  smtp: Partial<SmtpConfig> & { configured: boolean };
  whatsappNumber: string | null;
}> {
  const profile = await requirePermission("settings:company");
  const supabase = await createClient();

  const { data } = await supabase
    .from("company_settings")
    .select("smtp_host,smtp_port,smtp_user,smtp_from_name,smtp_from_email,whatsapp_number")
    .eq("company_id", profile.company_id)
    .single();

  return {
    smtp: {
      host: data?.smtp_host ?? "",
      port: data?.smtp_port ?? 465,
      user: data?.smtp_user ?? "",
      fromName: data?.smtp_from_name ?? "",
      fromEmail: data?.smtp_from_email ?? "",
      configured: !!(data?.smtp_host && data?.smtp_user),
    },
    whatsappNumber: data?.whatsapp_number ?? null,
  };
}

export async function updateIntegrationSettings(
  formData: FormData
): Promise<ActionResult> {
  const profile = await requirePermission("settings:company");
  const admin = createAdminClient();

  const smtpPass = formData.get("smtp_pass") as string | null;

  const updates: Record<string, unknown> = {
    smtp_host: (formData.get("smtp_host") as string) || null,
    smtp_port: parseInt(formData.get("smtp_port") as string) || 465,
    smtp_user: (formData.get("smtp_user") as string) || null,
    smtp_from_name: (formData.get("smtp_from_name") as string) || null,
    smtp_from_email: (formData.get("smtp_from_email") as string) || null,
    whatsapp_number: (formData.get("whatsapp_number") as string) || null,
  };

  if (smtpPass && smtpPass.trim() !== "") {
    updates.smtp_pass = smtpPass;
  }

  const { error } = await admin
    .from("company_settings")
    .update(updates)
    .eq("company_id", profile.company_id);

  if (error) return { success: false, error: error.message };

  revalidatePath("/settings/integrations");
  return { success: true };
}

export async function getCompanySmtpConfig(
  companyId: string
): Promise<SmtpConfig | null> {
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const admin = createAdminClient();

  const { data } = await admin
    .from("company_settings")
    .select("smtp_host,smtp_port,smtp_user,smtp_pass,smtp_from_name,smtp_from_email")
    .eq("company_id", companyId)
    .single();

  if (!data?.smtp_host || !data?.smtp_user || !data?.smtp_pass) return null;

  return {
    host: data.smtp_host,
    port: data.smtp_port ?? 465,
    user: data.smtp_user,
    pass: data.smtp_pass,
    fromName: data.smtp_from_name ?? data.smtp_user,
    fromEmail: data.smtp_from_email ?? data.smtp_user,
  };
}

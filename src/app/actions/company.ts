"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePermission } from "@/lib/auth/guard";
import { encrypt, decrypt } from "@/lib/crypto/encrypt";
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
    pdf_accent_color: (formData.get("pdf_accent_color") as string) || "#1a1a1a",
    proposal_pdf_layout: (formData.get("proposal_pdf_layout") as string) || "classic",
    invoice_pdf_layout: (formData.get("invoice_pdf_layout") as string) || "classic",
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

const LOGO_BUCKET = "company-logos";
const ALLOWED_MIME = ["image/png", "image/jpeg", "image/webp"];
const MAX_SIZE = 2 * 1024 * 1024; // 2 MB

async function ensureBucket(admin: ReturnType<typeof createAdminClient>) {
  const { error } = await admin.storage.createBucket(LOGO_BUCKET, {
    public: true,
    allowedMimeTypes: ALLOWED_MIME,
    fileSizeLimit: MAX_SIZE,
  });
  // ignore "already exists" error
  if (error && !error.message.includes("already exists")) {
    throw error;
  }
}

export async function uploadCompanyLogo(formData: FormData): Promise<ActionResult & { url?: string }> {
  const profile = await requirePermission("settings:company");
  const admin = createAdminClient();

  const file = formData.get("logo") as File | null;
  if (!file || file.size === 0) return { success: false, error: "No file provided." };
  if (!ALLOWED_MIME.includes(file.type)) return { success: false, error: "Only PNG, JPG, or WebP images are allowed." };
  if (file.size > MAX_SIZE) return { success: false, error: "File must be under 2 MB." };

  await ensureBucket(admin);

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${profile.company_id}/logo.${ext}`;
  const bytes = await file.arrayBuffer();

  const { error: upErr } = await admin.storage
    .from(LOGO_BUCKET)
    .upload(path, bytes, { contentType: file.type, upsert: true });

  if (upErr) return { success: false, error: upErr.message };

  const { data: urlData } = admin.storage.from(LOGO_BUCKET).getPublicUrl(path);
  const logoUrl = `${urlData.publicUrl}?t=${Date.now()}`;

  const { error: dbErr } = await admin
    .from("companies")
    .update({ logo_url: logoUrl })
    .eq("id", profile.company_id);

  if (dbErr) return { success: false, error: dbErr.message };

  revalidatePath("/settings/company");
  return { success: true, url: logoUrl };
}

export async function deleteCompanyLogo(): Promise<ActionResult> {
  const profile = await requirePermission("settings:company");
  const admin = createAdminClient();

  for (const ext of ["png", "jpg", "webp"]) {
    await admin.storage.from(LOGO_BUCKET).remove([`${profile.company_id}/logo.${ext}`]);
  }

  const { error } = await admin
    .from("companies")
    .update({ logo_url: null })
    .eq("id", profile.company_id);

  if (error) return { success: false, error: error.message };

  revalidatePath("/settings/company");
  return { success: true };
}

const SIG_BUCKET = "company-signatures";
const SIG_MIME = ["image/png"];
const SIG_MAX = 1 * 1024 * 1024; // 1 MB

async function ensureSigBucket(admin: ReturnType<typeof createAdminClient>) {
  const { error } = await admin.storage.createBucket(SIG_BUCKET, {
    public: true,
    allowedMimeTypes: SIG_MIME,
    fileSizeLimit: SIG_MAX,
  });
  if (error && !error.message.includes("already exists")) throw error;
}

export async function uploadCompanySignature(formData: FormData): Promise<ActionResult & { url?: string }> {
  const profile = await requirePermission("settings:company");
  const admin = createAdminClient();

  const file = formData.get("signature") as File | null;
  if (!file || file.size === 0) return { success: false, error: "No file provided." };
  if (file.type !== "image/png") return { success: false, error: "Only PNG images are allowed for signatures." };
  if (file.size > SIG_MAX) return { success: false, error: "File must be under 1 MB." };

  await ensureSigBucket(admin);

  const path = `${profile.company_id}/signature.png`;
  const bytes = await file.arrayBuffer();

  const { error: upErr } = await admin.storage
    .from(SIG_BUCKET)
    .upload(path, bytes, { contentType: "image/png", upsert: true });

  if (upErr) return { success: false, error: upErr.message };

  const { data: urlData } = admin.storage.from(SIG_BUCKET).getPublicUrl(path);
  const sigUrl = `${urlData.publicUrl}?t=${Date.now()}`;

  const { error: dbErr } = await admin
    .from("companies")
    .update({ signature_url: sigUrl })
    .eq("id", profile.company_id);

  if (dbErr) return { success: false, error: dbErr.message };

  revalidatePath("/settings/company");
  return { success: true, url: sigUrl };
}

export async function deleteCompanySignature(): Promise<ActionResult> {
  const profile = await requirePermission("settings:company");
  const admin = createAdminClient();

  await admin.storage.from(SIG_BUCKET).remove([`${profile.company_id}/signature.png`]);

  const { error } = await admin
    .from("companies")
    .update({ signature_url: null })
    .eq("id", profile.company_id);

  if (error) return { success: false, error: error.message };

  revalidatePath("/settings/company");
  return { success: true };
}

const QR_BUCKET = "company-qrcodes";
const QR_MIME = ["image/png", "image/jpeg", "image/webp"];
const QR_MAX = 1 * 1024 * 1024; // 1 MB

async function ensureQrBucket(admin: ReturnType<typeof createAdminClient>) {
  const { error } = await admin.storage.createBucket(QR_BUCKET, {
    public: true,
    allowedMimeTypes: QR_MIME,
    fileSizeLimit: QR_MAX,
  });
  if (error && !error.message.includes("already exists")) throw error;
}

export async function uploadCompanyQr(formData: FormData): Promise<ActionResult & { url?: string }> {
  const profile = await requirePermission("settings:company");
  const admin = createAdminClient();

  const file = formData.get("qr") as File | null;
  if (!file || file.size === 0) return { success: false, error: "No file provided." };
  if (!QR_MIME.includes(file.type)) return { success: false, error: "Only PNG, JPG, or WebP images are allowed." };
  if (file.size > QR_MAX) return { success: false, error: "File must be under 1 MB." };

  await ensureQrBucket(admin);

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const storagePath = `${profile.company_id}/payment-qr.${ext}`;
  const bytes = await file.arrayBuffer();

  const { error: upErr } = await admin.storage
    .from(QR_BUCKET)
    .upload(storagePath, bytes, { contentType: file.type, upsert: true });

  if (upErr) return { success: false, error: upErr.message };

  const { data: urlData } = admin.storage.from(QR_BUCKET).getPublicUrl(storagePath);
  const qrUrl = `${urlData.publicUrl}?t=${Date.now()}`;

  const { error: dbErr } = await admin
    .from("companies")
    .update({ payment_qr_url: qrUrl })
    .eq("id", profile.company_id);

  if (dbErr) return { success: false, error: dbErr.message };

  revalidatePath("/settings/company");
  return { success: true, url: qrUrl };
}

export async function deleteCompanyQr(): Promise<ActionResult> {
  const profile = await requirePermission("settings:company");
  const admin = createAdminClient();

  for (const ext of ["png", "jpg", "webp"]) {
    await admin.storage.from(QR_BUCKET).remove([`${profile.company_id}/payment-qr.${ext}`]);
  }

  const { error } = await admin
    .from("companies")
    .update({ payment_qr_url: null })
    .eq("id", profile.company_id);

  if (error) return { success: false, error: error.message };

  revalidatePath("/settings/company");
  return { success: true };
}

export async function getIntegrationSettings(): Promise<{
  smtp: Partial<SmtpConfig> & { configured: boolean };
  whatsappNumber: string | null;
  reminders: { enabled: boolean; daysBefore: number; overdueDays: number[] };
  razorpay: { keyId: string; configured: boolean };
}> {
  const profile = await requirePermission("settings:company");
  const supabase = await createClient();

  const { data } = await supabase
    .from("company_settings")
    .select("smtp_host,smtp_port,smtp_user,smtp_from_name,smtp_from_email,whatsapp_number,reminders_enabled,reminder_days_before,reminder_overdue_days,razorpay_key_id")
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
    reminders: {
      enabled: data?.reminders_enabled ?? false,
      daysBefore: data?.reminder_days_before ?? 3,
      overdueDays: data?.reminder_overdue_days ?? [1, 7, 14],
    },
    razorpay: {
      keyId: data?.razorpay_key_id ?? "",
      configured: !!(data?.razorpay_key_id),
    },
  };
}

export async function updateIntegrationSettings(
  formData: FormData
): Promise<ActionResult> {
  const profile = await requirePermission("settings:company");
  const admin = createAdminClient();

  const smtpPass = formData.get("smtp_pass") as string | null;

  const overdueDaysRaw = (formData.get("reminder_overdue_days") as string) ?? "";
  const overdueDays = overdueDaysRaw
    ? overdueDaysRaw.split(",").map(Number).filter(n => !isNaN(n) && n > 0)
    : [1, 7, 14];

  const rzKeyId = formData.get("razorpay_key_id") as string | null;
  const rzSecret = formData.get("razorpay_key_secret") as string | null;

  const updates: Record<string, unknown> = {
    smtp_host: (formData.get("smtp_host") as string) || null,
    smtp_port: parseInt(formData.get("smtp_port") as string) || 465,
    smtp_user: (formData.get("smtp_user") as string) || null,
    smtp_from_name: (formData.get("smtp_from_name") as string) || null,
    smtp_from_email: (formData.get("smtp_from_email") as string) || null,
    whatsapp_number: (formData.get("whatsapp_number") as string) || null,
    reminders_enabled: formData.get("reminders_enabled") === "1",
    reminder_days_before: parseInt(formData.get("reminder_days_before") as string) || 3,
    reminder_overdue_days: overdueDays,
  };

  if (smtpPass && smtpPass.trim() !== "") {
    updates.smtp_pass = encrypt(smtpPass);
  }

  if (rzKeyId !== null) {
    updates.razorpay_key_id = rzKeyId || null;
  }
  if (rzSecret && rzSecret.trim() !== "") {
    updates.razorpay_key_secret = encrypt(rzSecret);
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
    pass: decrypt(data.smtp_pass),
    fromName: data.smtp_from_name ?? data.smtp_user,
    fromEmail: data.smtp_from_email ?? data.smtp_user,
  };
}

// ─── Document sequence management ────────────────────────────────────────────

export interface DocumentSequenceRow {
  id: string;
  document_type: "invoice" | "proposal";
  financial_year: string;
  prefix: string;
  last_number: number;
  updated_at: string;
}

export async function getDocumentSequences(): Promise<DocumentSequenceRow[]> {
  const profile = await requirePermission("settings:company");
  const supabase = await createClient();

  const { data } = await supabase
    .from("document_sequences")
    .select("id, document_type, financial_year, prefix, last_number, updated_at")
    .eq("company_id", profile.company_id)
    .order("financial_year", { ascending: false });

  return (data ?? []) as DocumentSequenceRow[];
}

export async function importDocumentSequence(
  documentType: "invoice" | "proposal",
  financialYear: string,
  lastNumber: number
): Promise<ActionResult> {
  const profile = await requirePermission("settings:company");

  if (!["invoice", "proposal"].includes(documentType)) {
    return { success: false, error: "Invalid document type." };
  }
  if (!/^\d{2}-\d{2}$/.test(financialYear)) {
    return { success: false, error: "Invalid financial year format (expected YY-YY)." };
  }
  if (!Number.isInteger(lastNumber) || lastNumber < 0 || lastNumber > 99999) {
    return { success: false, error: "Last number must be between 0 and 99999." };
  }

  const admin = createAdminClient();
  const { error } = await admin.rpc("set_document_sequence", {
    p_company_id: profile.company_id,
    p_document_type: documentType,
    p_financial_year: financialYear,
    p_last_number: lastNumber,
  });

  if (error) return { success: false, error: error.message };

  revalidatePath("/settings/documents");
  return { success: true };
}

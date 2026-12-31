"use server";

import { redirect } from "next/navigation";
import { revalidatePath, cacheTag, cacheLife, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getAuthenticatedProfile,
  requirePermission,
} from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import type { Client, UserRole } from "@/types";

async function fetchClientsList(companyId: string): Promise<Client[]> {
  "use cache";
  cacheTag(`clients:${companyId}`);
  cacheLife("minutes");
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("clients")
    .select("*")
    .eq("company_id", companyId)
    .eq("is_deleted", false)
    .order("client_name", { ascending: true });
  if (error) throw new Error("Failed to load clients");
  return data as Client[];
}

export async function getClients(): Promise<Client[]> {
  const profile = await getAuthenticatedProfile();
  return fetchClientsList(profile.company_id);
}

export async function getClient(id: string): Promise<Client> {
  const profile = await getAuthenticatedProfile();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (error || !data) {
    redirect("/clients");
  }

  return data as Client;
}

export async function getCompanyGstin(): Promise<string | null> {
  const profile = await getAuthenticatedProfile();
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("companies")
    .select("gstin")
    .eq("id", profile.company_id)
    .single();
  return (data as { gstin?: string | null } | null)?.gstin ?? null;
}

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

async function validateGstin(
  gstinInput: string | null,
  companyId: string,
  supabase: ReturnType<typeof createAdminClient>
): Promise<string | null> {
  if (!gstinInput) return null;
  if (!GSTIN_REGEX.test(gstinInput)) {
    return "Invalid GSTIN format. It should look like 29ABCDE1234F1Z5 (15 characters).";
  }
  const { data: company } = await supabase
    .from("companies")
    .select("gstin")
    .eq("id", companyId)
    .single();
  if (company?.gstin && company.gstin === gstinInput) {
    return "Client GSTIN cannot be the same as your company's GSTIN.";
  }
  return null;
}

export async function createClientAction(
  formData: FormData
): Promise<{ error?: string }> {
  const profile = await requirePermission("clients:create");
  const supabase = createAdminClient();

  const clientName = formData.get("client_name") as string;
  if (!clientName?.trim()) {
    return { error: "Client name is required." };
  }

  const gstinInput = (formData.get("gstin") as string)?.trim().toUpperCase() || null;
  const gstinError = await validateGstin(gstinInput, profile.company_id, supabase);
  if (gstinError) return { error: gstinError };

  // Duplicate name check
  const { data: existing } = await supabase
    .from("clients")
    .select("id, client_name, company_name")
    .eq("company_id", profile.company_id)
    .eq("is_deleted", false)
    .ilike("client_name", clientName.trim())
    .limit(1);
  if (existing && existing.length > 0) {
    const ex = existing[0] as { client_name: string; company_name?: string | null };
    const label = ex.company_name ? `${ex.client_name} (${ex.company_name})` : ex.client_name;
    return {
      error: `A client named "${label}" already exists. If this is a different person, use a slightly different name (e.g. add a company suffix). Otherwise find them in the client list.`,
    };
  }

  const { error } = await supabase.from("clients").insert({
    company_id: profile.company_id,
    client_name: clientName.trim(),
    company_name: (formData.get("company_name") as string)?.trim() || null,
    email: (formData.get("email") as string)?.trim() || null,
    phone: (formData.get("phone") as string)?.trim() || null,
    alternate_phone:
      (formData.get("alternate_phone") as string)?.trim() || null,
    website: (formData.get("website") as string)?.trim() || null,
    gstin: gstinInput,
    billing_address:
      (formData.get("billing_address") as string)?.trim() || null,
    shipping_address:
      (formData.get("shipping_address") as string)?.trim() || null,
    city: (formData.get("city") as string)?.trim() || null,
    state: (formData.get("state") as string)?.trim() || null,
    state_code: (formData.get("state_code") as string)?.trim() || null,
    country: (formData.get("country") as string)?.trim() || "India",
    pincode: (formData.get("pincode") as string)?.trim() || null,
    client_type:
      (formData.get("client_type") as string)?.trim() || null,
    notes: (formData.get("notes") as string)?.trim() || null,
    created_by: profile.id,
  });

  if (error) {
    return { error: "Failed to create client. Please try again." };
  }

  revalidatePath("/clients");
  updateTag(`clients:${profile.company_id}`);
  updateTag(`dashboard:${profile.company_id}`);
  redirect("/clients");
}

export async function updateClientAction(
  id: string,
  formData: FormData
): Promise<{ error?: string }> {
  const profile = await requirePermission("clients:edit");
  const supabase = createAdminClient();

  const clientName = formData.get("client_name") as string;
  if (!clientName?.trim()) {
    return { error: "Client name is required." };
  }

  const gstinInput = (formData.get("gstin") as string)?.trim().toUpperCase() || null;
  const gstinError = await validateGstin(gstinInput, profile.company_id, supabase);
  if (gstinError) return { error: gstinError };

  const { error } = await supabase
    .from("clients")
    .update({
      client_name: clientName.trim(),
      company_name:
        (formData.get("company_name") as string)?.trim() || null,
      email: (formData.get("email") as string)?.trim() || null,
      phone: (formData.get("phone") as string)?.trim() || null,
      alternate_phone:
        (formData.get("alternate_phone") as string)?.trim() || null,
      website: (formData.get("website") as string)?.trim() || null,
      gstin: gstinInput,
      billing_address:
        (formData.get("billing_address") as string)?.trim() || null,
      shipping_address:
        (formData.get("shipping_address") as string)?.trim() || null,
      city: (formData.get("city") as string)?.trim() || null,
      state: (formData.get("state") as string)?.trim() || null,
      state_code: (formData.get("state_code") as string)?.trim() || null,
      country: (formData.get("country") as string)?.trim() || "India",
      pincode: (formData.get("pincode") as string)?.trim() || null,
      client_type:
        (formData.get("client_type") as string)?.trim() || null,
      notes: (formData.get("notes") as string)?.trim() || null,
    })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return { error: "Failed to update client. Please try again." };
  }

  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  updateTag(`clients:${profile.company_id}`);
  updateTag(`dashboard:${profile.company_id}`);
  redirect(`/clients/${id}`);
}

export async function toggleClientArchive(
  id: string,
  archive: boolean
): Promise<{ error?: string }> {
  const profile = await requirePermission("clients:archive");
  const supabase = createAdminClient();

  const { error } = await supabase
    .from("clients")
    .update({ is_archived: archive })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return { error: `Failed to ${archive ? "archive" : "restore"} client.` };
  }

  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  updateTag(`clients:${profile.company_id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

export async function deleteClient(id: string): Promise<{ error?: string }> {
  const profile = await requirePermission("clients:delete");
  const supabase = createAdminClient();

  const { error } = await supabase
    .from("clients")
    .update({ is_deleted: true, deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return { error: "Failed to delete client." };
  }

  revalidatePath("/clients");
  revalidatePath("/trash");
  updateTag(`clients:${profile.company_id}`);
  updateTag(`dashboard:${profile.company_id}`);
  redirect("/clients");
}

export async function restoreClient(id: string): Promise<{ error?: string }> {
  const profile = await requirePermission("clients:delete");
  const supabase = createAdminClient();

  const { error } = await supabase
    .from("clients")
    .update({ is_deleted: false, deleted_at: null })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return { error: "Failed to restore client." };
  }

  revalidatePath("/clients");
  revalidatePath("/trash");
  updateTag(`clients:${profile.company_id}`);
  return {};
}

export async function permanentlyDeleteClient(id: string): Promise<{ error?: string }> {
  const profile = await requirePermission("clients:delete");
  const supabase = createAdminClient();

  const { error } = await supabase
    .from("clients")
    .delete()
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .eq("is_deleted", true);

  if (error) {
    return { error: "Failed to permanently delete client." };
  }

  revalidatePath("/trash");
  updateTag(`clients:${profile.company_id}`);
  return {};
}

export async function getClientStats(clientId: string): Promise<{
  proposalCount: number;
  invoiceCount: number;
  totalInvoicedPaise: number;
  totalPaidPaise: number;
}> {
  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;
  const supabase = await createClient();

  const [proposalsResult, invoicesResult] = await Promise.all([
    supabase
      .from("proposals")
      .select("*", { count: "exact", head: true })
      .eq("company_id", profile.company_id)
      .eq("client_id", clientId),
    supabase
      .from("invoices")
      .select("grand_total_paise, outstanding_paise")
      .eq("company_id", profile.company_id)
      .eq("client_id", clientId)
      .neq("status", "cancelled"),
  ]);

  const totalInvoicedPaise = (invoicesResult.data ?? []).reduce(
    (sum, inv) => sum + (inv.grand_total_paise ?? 0),
    0
  );

  const totalOutstanding = (invoicesResult.data ?? []).reduce(
    (sum, inv) => sum + (inv.outstanding_paise ?? 0),
    0
  );

  return {
    proposalCount: proposalsResult.count ?? 0,
    invoiceCount: invoicesResult.data?.length ?? 0,
    totalInvoicedPaise: hasPermission(role, "dashboard:view_financial")
      ? totalInvoicedPaise
      : 0,
    totalPaidPaise: hasPermission(role, "dashboard:view_financial")
      ? totalInvoicedPaise - totalOutstanding
      : 0,
  };
}

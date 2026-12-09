"use server";

import { redirect } from "next/navigation";
import { revalidatePath, cacheTag, cacheLife, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getAuthenticatedProfile,
  requirePermission,
} from "@/lib/auth/guard";
import type { Service } from "@/types";

async function fetchServicesList(companyId: string): Promise<Service[]> {
  "use cache";
  cacheTag(`services:${companyId}`);
  cacheLife("minutes");
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("services")
    .select("*")
    .eq("company_id", companyId)
    .order("name", { ascending: true });
  if (error) throw new Error("Failed to load services");
  return (data ?? []) as Service[];
}

export async function getServices(options?: {
  search?: string;
  category?: string;
  showInactive?: boolean;
}): Promise<Service[]> {
  const profile = await getAuthenticatedProfile();
  const all = await fetchServicesList(profile.company_id);

  let result = all;
  if (!options?.showInactive) result = result.filter((s) => s.is_active);
  if (options?.category && options.category !== "all")
    result = result.filter((s) => s.category === options.category);
  if (options?.search) {
    const term = options.search.toLowerCase();
    result = result.filter(
      (s) =>
        s.name.toLowerCase().includes(term) ||
        s.description?.toLowerCase().includes(term) ||
        s.hsn_sac?.toLowerCase().includes(term)
    );
  }
  return result;
}

export async function getService(id: string): Promise<Service> {
  const profile = await getAuthenticatedProfile();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (error || !data) {
    redirect("/services");
  }

  return data as Service;
}

function parseRatePaise(value: string | null): number | null {
  if (!value?.trim()) return null;
  const rupees = parseFloat(value);
  if (isNaN(rupees) || rupees < 0) return null;
  return Math.round(rupees * 100);
}

function parseTaxPercent(value: string | null): number | null {
  if (!value?.trim()) return null;
  const pct = parseFloat(value);
  if (isNaN(pct) || pct < 0 || pct > 100) return null;
  return pct;
}

export async function createServiceAction(
  formData: FormData
): Promise<{ error?: string }> {
  const profile = await requirePermission("services:manage");
  const admin = createAdminClient();

  const name = formData.get("name") as string;
  if (!name?.trim()) {
    return { error: "Service name is required." };
  }

  const billingUnit = formData.get("billing_unit") as string;
  if (!billingUnit?.trim()) {
    return { error: "Billing unit is required." };
  }

  const { error } = await admin.from("services").insert({
    company_id: profile.company_id,
    name: name.trim(),
    category: (formData.get("category") as string)?.trim() || null,
    description: (formData.get("description") as string)?.trim() || null,
    billing_unit: billingUnit.trim(),
    default_rate_paise: parseRatePaise(
      formData.get("default_rate") as string
    ),
    hsn_sac: (formData.get("hsn_sac") as string)?.trim() || null,
    default_tax_percent: parseTaxPercent(
      formData.get("default_tax_percent") as string
    ),
  });

  if (error) {
    console.error("[createServiceAction] Supabase error:", error);
    return { error: `Failed to create service: ${error.message}` };
  }

  revalidatePath("/services");
  updateTag(`services:${profile.company_id}`);
  redirect("/services");
}

export async function updateServiceAction(
  id: string,
  formData: FormData
): Promise<{ error?: string }> {
  const profile = await requirePermission("services:manage");
  const admin = createAdminClient();

  const name = formData.get("name") as string;
  if (!name?.trim()) {
    return { error: "Service name is required." };
  }

  const billingUnit = formData.get("billing_unit") as string;
  if (!billingUnit?.trim()) {
    return { error: "Billing unit is required." };
  }

  const { error } = await admin
    .from("services")
    .update({
      name: name.trim(),
      category: (formData.get("category") as string)?.trim() || null,
      description: (formData.get("description") as string)?.trim() || null,
      billing_unit: billingUnit.trim(),
      default_rate_paise: parseRatePaise(
        formData.get("default_rate") as string
      ),
      hsn_sac: (formData.get("hsn_sac") as string)?.trim() || null,
      default_tax_percent: parseTaxPercent(
        formData.get("default_tax_percent") as string
      ),
    })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return { error: `Failed to update service: ${error.message}` };
  }

  revalidatePath("/services");
  updateTag(`services:${profile.company_id}`);
  redirect("/services");
}

export async function toggleServiceActive(
  id: string,
  isActive: boolean
): Promise<{ error?: string }> {
  const profile = await requirePermission("services:manage");
  const admin = createAdminClient();

  const { error } = await admin
    .from("services")
    .update({ is_active: isActive })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return {
      error: `Failed to ${isActive ? "activate" : "deactivate"} service.`,
    };
  }

  revalidatePath("/services");
  updateTag(`services:${profile.company_id}`);
  return {};
}

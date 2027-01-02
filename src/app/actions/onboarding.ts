"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { after } from "next/server";
import { processCompany } from "@/lib/mail/lifecycle-sender";

export interface OnboardingResult {
  success: boolean;
  error?: string;
}

function derivePrefixFromName(name: string): string {
  const words = name.trim().replace(/[^a-zA-Z0-9 ]/g, "").split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].substring(0, 3).toUpperCase();
  return words.map((w) => w[0]).join("").toUpperCase().substring(0, 5);
}

export async function createWorkspace(formData: FormData): Promise<OnboardingResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "Not authenticated. Please sign in." };

  const admin = createAdminClient();

  // Guard: user must not already have a profile (workspace already created)
  const { data: existing } = await admin.from("profiles").select("id").eq("id", user.id).single();
  if (existing) return { success: false, error: "Workspace already set up." };

  const companyName = (formData.get("companyName") as string)?.trim();
  const ownerName = (formData.get("ownerName") as string)?.trim()
    || (user.user_metadata?.full_name as string)
    || user.email!.split("@")[0];

  if (!companyName) return { success: false, error: "Company name is required." };

  // Create company with 30-day trial
  const { data: company, error: companyError } = await admin
    .from("companies")
    .insert({
      name: companyName,
      email: user.email,
      country: "India",
    })
    .select("id")
    .single();

  if (companyError || !company) {
    return { success: false, error: companyError?.message ?? "Failed to create workspace." };
  }

  // Create profile as owner; record terms acceptance (email users accepted at sign-up, social users accept on the onboarding form)
  const { error: profileError } = await admin.from("profiles").insert({
    id: user.id,
    company_id: company.id,
    full_name: ownerName,
    email: user.email!,
    role: "owner",
    is_active: true,
    terms_accepted_at: new Date().toISOString(),
  });

  if (profileError) {
    await admin.from("companies").delete().eq("id", company.id);
    return { success: false, error: profileError.message };
  }

  // Copy signup intent (plan/period/UTM) from user metadata into the company row
  const meta = (user.user_metadata ?? {}) as Record<string, string | undefined>;
  const signupPlan = meta.signup_plan;
  const signupPeriod = meta.signup_period;
  const signupUtmRaw = meta.signup_utm;
  const intentUpdates: Record<string, unknown> = {};
  if (signupPlan) intentUpdates.signup_plan = signupPlan;
  if (signupPeriod) intentUpdates.signup_period = signupPeriod;
  if (signupUtmRaw) {
    try { intentUpdates.signup_utm = JSON.parse(signupUtmRaw); } catch { /* ignore */ }
  }
  if (Object.keys(intentUpdates).length > 0) {
    await admin.from("companies").update(intentUpdates).eq("id", company.id);
  }

  // Create default company settings — prefix derived from company name
  const prefix = derivePrefixFromName(companyName);
  await admin.from("company_settings").insert({
    company_id: company.id,
    invoice_prefix: prefix,
    proposal_prefix: `${prefix}/PROP`,
    financial_year_start_month: 4,
  });

  // Welcome email (sent once, only when lifecycle emails are switched on). Runs after the response and never blocks onboarding.
  after(async () => {
    try {
      await processCompany(createAdminClient(), company.id, new Date(), false);
    } catch {
      console.error("[mail] welcome email failed");
    }
  });

  return { success: true };
}

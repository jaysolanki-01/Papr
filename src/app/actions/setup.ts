"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

interface SetupResult {
  success: boolean;
  error?: string;
}

export async function setupCompany(formData: FormData): Promise<SetupResult> {
  const companyName = formData.get("companyName") as string;
  const ownerName = formData.get("ownerName") as string;
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (!companyName || !ownerName || !email || !password) {
    return { success: false, error: "All fields are required." };
  }

  if (password.length < 8) {
    return { success: false, error: "Password must be at least 8 characters." };
  }

  const supabase = await createClient();

  const { count } = await supabase
    .from("companies")
    .select("*", { count: "exact", head: true });

  if (count && count > 0) {
    return { success: false, error: "Setup has already been completed." };
  }

  const admin = createAdminClient();

  const { data: authUser, error: authError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

  if (authError) {
    return { success: false, error: authError.message };
  }

  const { data: company, error: companyError } = await admin
    .from("companies")
    .insert({
      name: companyName,
      email,
      country: "India",
      cin: process.env.COMPANY_CIN ?? null,
    })
    .select("id")
    .single();

  if (companyError) {
    await admin.auth.admin.deleteUser(authUser.user.id);
    return { success: false, error: companyError.message };
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: authUser.user.id,
    company_id: company.id,
    full_name: ownerName,
    email,
    role: "owner",
    is_active: true,
  });

  if (profileError) {
    await admin.from("companies").delete().eq("id", company.id);
    await admin.auth.admin.deleteUser(authUser.user.id);
    return { success: false, error: profileError.message };
  }

  const { error: settingsError } = await admin
    .from("company_settings")
    .insert({
      company_id: company.id,
      invoice_prefix: "SPL",
      proposal_prefix: "SAR/PROP",
      financial_year_start_month: 4,
    });

  if (settingsError) {
    await admin.from("profiles").delete().eq("id", authUser.user.id);
    await admin.from("companies").delete().eq("id", company.id);
    await admin.auth.admin.deleteUser(authUser.user.id);
    return { success: false, error: settingsError.message };
  }

  return { success: true };
}

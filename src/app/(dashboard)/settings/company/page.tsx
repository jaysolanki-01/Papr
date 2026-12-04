import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import type { Company, CompanySettings, UserRole } from "@/types";
import { CompanySettingsForm } from "./company-settings-form";

export default async function CompanySettingsPage() {
  const profile = await getAuthenticatedProfile();

  if (!hasPermission(profile.role as UserRole, "settings:company")) {
    redirect("/dashboard");
  }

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Company Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your company information, banking details, and document
          settings.
        </p>
      </div>
      <CompanySettingsForm
        company={companyResult.data as Company}
        settings={settingsResult.data as CompanySettings}
      />
    </div>
  );
}

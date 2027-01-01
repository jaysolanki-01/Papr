import { redirect } from "next/navigation";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import { getLegalSettings } from "@/app/actions/legal-notice";
import { LegalSettingsForm } from "./legal-settings-form";
import type { UserRole } from "@/types";

export default async function LegalSettingsPage() {
  const profile = await getAuthenticatedProfile();

  if (!hasPermission(profile.role as UserRole, "legal:manage")) {
    redirect("/dashboard");
  }

  const settings = await getLegalSettings();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Legal Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure legal notice defaults for overdue payment recovery (India).
        </p>
      </div>
      <LegalSettingsForm settings={settings} />
    </div>
  );
}

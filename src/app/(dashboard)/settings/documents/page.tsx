import { connection } from "next/server";
import { getCompanyWithSettings } from "@/app/actions/company";
import { DocumentSettingsForm } from "@/components/settings/document-settings-form";

export const instant = false;

export default async function DocumentSettingsPage() {
  await connection();
  const { settings } = await getCompanyWithSettings();

  if (!settings) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Document Settings
          </h1>
          <p className="text-sm text-destructive">
            Company settings not found. Please complete company setup first.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Document Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure invoice and proposal numbering, default terms, and
          signatory details.
        </p>
      </div>
      <DocumentSettingsForm settings={settings} />
    </div>
  );
}

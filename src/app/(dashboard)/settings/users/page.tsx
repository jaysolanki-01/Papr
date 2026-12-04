import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import type { Profile, UserRole } from "@/types";
import { UserManagementPanel } from "./user-management-panel";

export default async function UserManagementPage() {
  const profile = await getAuthenticatedProfile();

  if (!hasPermission(profile.role as UserRole, "settings:users")) {
    redirect("/dashboard");
  }

  const supabase = await createClient();
  const { data: members } = await supabase
    .from("profiles")
    .select("*")
    .eq("company_id", profile.company_id)
    .order("created_at", { ascending: true });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          User Management
        </h1>
        <p className="text-sm text-muted-foreground">
          Invite team members and manage roles.
        </p>
      </div>
      <UserManagementPanel
        currentUser={profile}
        members={(members ?? []) as Profile[]}
      />
    </div>
  );
}

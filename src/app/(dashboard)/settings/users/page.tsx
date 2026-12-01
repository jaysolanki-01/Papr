import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasPermission } from "@/lib/permissions/roles";
import type { Profile, UserRole } from "@/types";
import { UserManagementPanel } from "./user-management-panel";

export const instant = false;

export default async function UserManagementPage() {
  await connection();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile || !hasPermission(profile.role as UserRole, "settings:users")) {
    redirect("/dashboard");
  }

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
        currentUser={profile as Profile}
        members={(members ?? []) as Profile[]}
      />
    </div>
  );
}

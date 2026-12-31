"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth/guard";
import type { Profile, UserRole } from "@/types";

interface ActionResult {
  success: boolean;
  error?: string;
}

export async function getTeamMembers(): Promise<Profile[]> {
  const profile = await requirePermission("settings:users");
  const supabase = await createClient();

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("company_id", profile.company_id)
    .order("created_at", { ascending: true });

  return (data ?? []) as Profile[];
}

export async function inviteUser(formData: FormData): Promise<ActionResult> {
  const profile = await requirePermission("settings:users");

  const email = formData.get("email") as string;
  const fullName = formData.get("full_name") as string;
  const role = formData.get("role") as UserRole;

  if (!email || !fullName || !role) {
    return { success: false, error: "All fields are required." };
  }

  const validRoles: UserRole[] = ["admin", "employee", "accountant"];
  if (!validRoles.includes(role)) {
    return { success: false, error: "Invalid role." };
  }

  if (profile.role !== "owner" && role === "admin") {
    return { success: false, error: "Only the owner can assign admin roles." };
  }

  const admin = createAdminClient();

  // Enforce plan user limit before inviting
  try {
    const { assertPlanLimit } = await import("@/lib/billing/limits");
    await assertPlanLimit(profile.company_id, "user");
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Plan limit reached." };
  }

  const { data: existing } = await admin
    .from("profiles")
    .select("id")
    .eq("company_id", profile.company_id)
    .eq("email", email)
    .maybeSingle();

  if (existing) {
    return { success: false, error: "A user with this email already exists." };
  }

  const array = new Uint8Array(24);
  crypto.getRandomValues(array);
  const tempPassword = Buffer.from(array).toString("base64url");

  const { data: authUser, error: authError } =
    await admin.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
    });

  if (authError) {
    return { success: false, error: authError.message };
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: authUser.user.id,
    company_id: profile.company_id,
    full_name: fullName,
    email,
    role,
    is_active: true,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(authUser.user.id);
    return { success: false, error: profileError.message };
  }

  revalidatePath("/settings/users");
  return { success: true };
}

export async function updateUserRole(
  userId: string,
  newRole: UserRole
): Promise<ActionResult> {
  const profile = await requirePermission("settings:users");

  if (profile.role !== "owner") {
    return { success: false, error: "Only the owner can change roles." };
  }

  if (userId === profile.id) {
    return { success: false, error: "You cannot change your own role." };
  }

  const validRoles: UserRole[] = ["admin", "employee", "accountant"];
  if (!validRoles.includes(newRole)) {
    return { success: false, error: "Invalid role." };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("profiles")
    .update({ role: newRole })
    .eq("id", userId)
    .eq("company_id", profile.company_id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/settings/users");
  updateTag(`profile:${userId}`);
  return { success: true };
}

export async function toggleUserActive(
  userId: string,
  isActive: boolean
): Promise<ActionResult> {
  const profile = await requirePermission("settings:users");

  if (profile.role !== "owner") {
    return { success: false, error: "Only the owner can deactivate users." };
  }

  if (userId === profile.id) {
    return { success: false, error: "You cannot deactivate yourself." };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("profiles")
    .update({ is_active: isActive })
    .eq("id", userId)
    .eq("company_id", profile.company_id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/settings/users");
  updateTag(`profile:${userId}`);
  return { success: true };
}

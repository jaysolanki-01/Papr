"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasPermission } from "@/lib/permissions/roles";
import type { Profile, UserRole } from "@/types";

export async function getAuthenticatedProfile(): Promise<Profile> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) {
    redirect("/login");
  }

  return profile as Profile;
}

export async function requirePermission(
  permission: Parameters<typeof hasPermission>[1]
): Promise<Profile> {
  const profile = await getAuthenticatedProfile();

  if (!hasPermission(profile.role as UserRole, permission)) {
    redirect("/dashboard");
  }

  return profile;
}

export async function requireRole(
  ...roles: UserRole[]
): Promise<Profile> {
  const profile = await getAuthenticatedProfile();

  if (!roles.includes(profile.role as UserRole)) {
    redirect("/dashboard");
  }

  return profile;
}

export async function requireSuperAdmin(): Promise<Profile> {
  const profile = await getAuthenticatedProfile();

  if (profile.role !== "super_admin") {
    redirect("/dashboard");
  }

  return profile;
}

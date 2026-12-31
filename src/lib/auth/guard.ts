"use server";

import { cache } from "react";
import { redirect } from "next/navigation";
import { cacheTag, cacheLife } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasPermission } from "@/lib/permissions/roles";
import type { Profile, UserRole } from "@/types";

async function fetchProfileById(userId: string): Promise<Profile | null> {
  "use cache";
  cacheTag(`profile:${userId}`);
  cacheLife("minutes");
  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();
  return (data as Profile) ?? null;
}

export const getAuthenticatedProfile = cache(async (): Promise<Profile> => {
  const supabase = await createClient();
  // getUser() verifies the JWT server-side with Supabase Auth on every request.
  // This prevents replayed or forged tokens from passing the auth check.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await fetchProfileById(user.id);

  // Signed in and verified but no workspace yet (signed up, never finished setting up): go and finish.
  // Sending them to /login here looped forever, because signed-in users are bounced from /login to /dashboard.
  if (!profile) {
    redirect("/onboarding");
  }

  if (!profile.is_active) {
    redirect("/login");
  }

  return profile;
});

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

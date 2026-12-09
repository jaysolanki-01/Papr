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
  // getSession reads the JWT from the cookie with no network call.
  // getUser() would make a round-trip to Supabase Auth on every navigation.
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    redirect("/login");
  }

  const profile = await fetchProfileById(session.user.id);

  if (!profile) {
    redirect("/login");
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

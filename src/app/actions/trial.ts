"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedProfile } from "@/lib/auth/guard";

export interface TrialStatus {
  plan: string;
  daysLeft: number;
  isExpired: boolean;
  isTrial: boolean;
}

export async function getTrialStatus(): Promise<TrialStatus> {
  const profile = await getAuthenticatedProfile();
  const admin = createAdminClient();

  const { data } = await admin
    .from("companies")
    .select("plan, trial_ends_at")
    .eq("id", profile.company_id)
    .single();

  const plan = data?.plan ?? "trial";
  const trialEndsAt = data?.trial_ends_at ? new Date(data.trial_ends_at) : null;
  const now = new Date();
  const msLeft = trialEndsAt ? trialEndsAt.getTime() - now.getTime() : 0;
  const daysLeft = Math.max(0, Math.ceil(msLeft / 86400000));
  const isExpired = plan === "trial" && daysLeft === 0;
  const isTrial = plan === "trial";

  return { plan, daysLeft, isExpired, isTrial };
}

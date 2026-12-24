"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { revalidatePath } from "next/cache";

export type NotificationType =
  | "proposal_submitted"
  | "proposal_approved"
  | "proposal_rejected"
  | "proposal_sent"
  | "proposal_accepted"
  | "proposal_changes_requested"
  | "invoice_created"
  | "invoice_paid"
  | "payment_recorded"
  | "expense_added";

export interface Notification {
  id: string;
  company_id: string;
  user_id: string | null;
  type: NotificationType;
  title: string;
  body: string | null;
  link: string | null;
  source: string | null;
  read_at: string | null;
  created_at: string;
}

export async function createNotification({
  company_id,
  type,
  title,
  body,
  link,
  source,
}: {
  company_id: string;
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
  source?: string;
}): Promise<void> {
  const supabase = createAdminClient();
  await supabase.from("notifications").insert({
    company_id,
    type,
    title,
    body: body ?? null,
    link: link ?? null,
    source: source ?? null,
  });
}

export async function fetchNotifications(): Promise<Notification[]> {
  const profile = await getAuthenticatedProfile();
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("company_id", profile.company_id)
    .order("created_at", { ascending: false })
    .limit(30);
  return (data ?? []) as Notification[];
}

export async function getUnreadCount(): Promise<number> {
  const profile = await getAuthenticatedProfile();
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("company_id", profile.company_id)
    .is("read_at", null);
  return count ?? 0;
}

export async function markNotificationRead(id: string): Promise<void> {
  const profile = await getAuthenticatedProfile();
  const supabase = createAdminClient();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("company_id", profile.company_id);
  revalidatePath("/", "layout");
}

export async function markAllRead(): Promise<void> {
  const profile = await getAuthenticatedProfile();
  const supabase = createAdminClient();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("company_id", profile.company_id)
    .is("read_at", null);
  revalidatePath("/", "layout");
}

"use server";

import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import type { UserRole } from "@/types";

export interface DashboardStats {
  totalClients: number;
  totalProposals: number;
  pendingApprovals: number;
  acceptedProposals: number;
  totalInvoicedPaise: number;
  paymentsReceivedPaise: number;
  outstandingPaise: number;
  overdueInvoices: number;
}

export interface RecentProposal {
  id: string;
  project_title: string;
  status: string;
  total_paise: number;
  created_at: string;
  client: { client_name: string }[] | null;
}

export interface RecentInvoice {
  id: string;
  invoice_number: string | null;
  status: string;
  grand_total_paise: number;
  outstanding_paise: number;
  invoice_date: string;
  due_date: string | null;
  client: { client_name: string }[] | null;
}

export interface RecentActivity {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const profile = await getAuthenticatedProfile();
  const supabase = await createClient();
  const companyId = profile.company_id;

  const [
    clientsResult,
    proposalsResult,
    pendingResult,
    acceptedResult,
    invoicesResult,
    paymentsResult,
    overdueResult,
  ] = await Promise.all([
    supabase
      .from("clients")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("is_archived", false),
    supabase
      .from("proposals")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId),
    supabase
      .from("proposals")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("status", "pending_approval"),
    supabase
      .from("proposals")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("status", "accepted"),
    supabase
      .from("invoices")
      .select("grand_total_paise, outstanding_paise")
      .eq("company_id", companyId)
      .neq("status", "cancelled"),
    supabase
      .from("payments")
      .select("amount_paise")
      .eq("company_id", companyId),
    supabase
      .from("invoices")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("status", "overdue"),
  ]);

  const totalInvoicedPaise = (invoicesResult.data ?? []).reduce(
    (sum, inv) => sum + (inv.grand_total_paise ?? 0),
    0
  );

  const outstandingPaise = (invoicesResult.data ?? []).reduce(
    (sum, inv) => sum + (inv.outstanding_paise ?? 0),
    0
  );

  const paymentsReceivedPaise = (paymentsResult.data ?? []).reduce(
    (sum, pay) => sum + (pay.amount_paise ?? 0),
    0
  );

  return {
    totalClients: clientsResult.count ?? 0,
    totalProposals: proposalsResult.count ?? 0,
    pendingApprovals: pendingResult.count ?? 0,
    acceptedProposals: acceptedResult.count ?? 0,
    totalInvoicedPaise,
    paymentsReceivedPaise,
    outstandingPaise,
    overdueInvoices: overdueResult.count ?? 0,
  };
}

export async function getRecentProposals(): Promise<RecentProposal[]> {
  const profile = await getAuthenticatedProfile();
  const supabase = await createClient();

  const { data } = await supabase
    .from("proposals")
    .select("id, project_title, status, total_paise, created_at, client:clients(client_name)")
    .eq("company_id", profile.company_id)
    .order("created_at", { ascending: false })
    .limit(5);

  return (data ?? []) as RecentProposal[];
}

export async function getRecentInvoices(): Promise<RecentInvoice[]> {
  const profile = await getAuthenticatedProfile();
  const supabase = await createClient();

  const { data } = await supabase
    .from("invoices")
    .select("id, invoice_number, status, grand_total_paise, outstanding_paise, invoice_date, due_date, client:clients(client_name)")
    .eq("company_id", profile.company_id)
    .order("created_at", { ascending: false })
    .limit(5);

  return (data ?? []) as RecentInvoice[];
}

export async function getRecentActivity(): Promise<RecentActivity[]> {
  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;

  if (!hasPermission(role, "dashboard:view")) {
    return [];
  }

  const supabase = await createClient();

  const { data } = await supabase
    .from("activity_logs")
    .select("id, action, entity_type, entity_id, metadata, created_at")
    .eq("company_id", profile.company_id)
    .order("created_at", { ascending: false })
    .limit(10);

  return (data ?? []) as RecentActivity[];
}

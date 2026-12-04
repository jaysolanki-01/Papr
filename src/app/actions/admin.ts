"use server";

import { cacheTag, cacheLife } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireSuperAdmin } from "@/lib/auth/guard";
import type { Company, Profile, Invoice, Proposal, Client } from "@/types";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CompanySummary {
  company: Company;
  user_count: number;
  invoice_count: number;
  proposal_count: number;
  client_count: number;
  total_revenue_paise: number;
  owner_email: string | null;
}

export interface AdminOverviewStats {
  company_count: number;
  total_users: number;
  total_invoices: number;
  total_proposals: number;
  total_revenue_paise: number;
}

export interface CompanyDetail {
  company: Company;
  users: Profile[];
  invoices: Invoice[];
  proposals: Proposal[];
  clients: Client[];
  revenue_paise: number;
}

// ─── Cached fetchers (admin client = bypasses RLS) ────────────────────────────

async function fetchAllCompanies(): Promise<Company[]> {
  "use cache";
  cacheTag("admin:companies");
  cacheLife("seconds");
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("companies")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error("Failed to load companies");
  return data as Company[];
}

async function fetchAllProfiles(): Promise<Profile[]> {
  "use cache";
  cacheTag("admin:profiles");
  cacheLife("seconds");
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error("Failed to load profiles");
  return data as Profile[];
}

async function fetchAllInvoices(): Promise<Invoice[]> {
  "use cache";
  cacheTag("admin:invoices");
  cacheLife("seconds");
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("invoices")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error("Failed to load invoices");
  return data as Invoice[];
}

async function fetchAllProposals(): Promise<Proposal[]> {
  "use cache";
  cacheTag("admin:proposals");
  cacheLife("seconds");
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("proposals")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error("Failed to load proposals");
  return data as Proposal[];
}

async function fetchAllClients(): Promise<Client[]> {
  "use cache";
  cacheTag("admin:clients");
  cacheLife("seconds");
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("clients")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error("Failed to load clients");
  return data as Client[];
}

// ─── Public exports (guard-checked) ──────────────────────────────────────────

export async function getAdminOverview(): Promise<{
  stats: AdminOverviewStats;
  companies: CompanySummary[];
}> {
  await requireSuperAdmin();

  const [companies, profiles, invoices, proposals, clients] = await Promise.all([
    fetchAllCompanies(),
    fetchAllProfiles(),
    fetchAllInvoices(),
    fetchAllProposals(),
    fetchAllClients(),
  ]);

  const stats: AdminOverviewStats = {
    company_count: companies.length,
    total_users: profiles.filter((p) => p.role !== "super_admin").length,
    total_invoices: invoices.length,
    total_proposals: proposals.length,
    total_revenue_paise: invoices.reduce(
      (sum, inv) => sum + (inv.amount_paid_paise ?? 0),
      0
    ),
  };

  const companySummaries: CompanySummary[] = companies.map((company) => {
    const companyProfiles = profiles.filter(
      (p) => p.company_id === company.id && p.role !== "super_admin"
    );
    const companyInvoices = invoices.filter((i) => i.company_id === company.id);
    const companyProposals = proposals.filter(
      (p) => p.company_id === company.id
    );
    const companyClients = clients.filter((c) => c.company_id === company.id);
    const owner = companyProfiles.find((p) => p.role === "owner");
    const revenue = companyInvoices.reduce(
      (sum, inv) => sum + (inv.amount_paid_paise ?? 0),
      0
    );

    return {
      company,
      user_count: companyProfiles.length,
      invoice_count: companyInvoices.length,
      proposal_count: companyProposals.length,
      client_count: companyClients.length,
      total_revenue_paise: revenue,
      owner_email: owner?.email ?? null,
    };
  });

  return { stats, companies: companySummaries };
}

export async function getAdminCompanyDetail(
  companyId: string
): Promise<CompanyDetail> {
  await requireSuperAdmin();

  const [companies, profiles, invoices, proposals, clients] = await Promise.all([
    fetchAllCompanies(),
    fetchAllProfiles(),
    fetchAllInvoices(),
    fetchAllProposals(),
    fetchAllClients(),
  ]);

  const company = companies.find((c) => c.id === companyId);
  if (!company) throw new Error("Company not found");

  const companyProfiles = profiles.filter(
    (p) => p.company_id === companyId && p.role !== "super_admin"
  );
  const companyInvoices = invoices
    .filter((i) => i.company_id === companyId)
    .slice(0, 50);
  const companyProposals = proposals
    .filter((p) => p.company_id === companyId)
    .slice(0, 50);
  const companyClients = clients.filter((c) => c.company_id === companyId);
  const revenue = companyInvoices.reduce(
    (sum, inv) => sum + (inv.amount_paid_paise ?? 0),
    0
  );

  return {
    company,
    users: companyProfiles,
    invoices: companyInvoices,
    proposals: companyProposals,
    clients: companyClients,
    revenue_paise: revenue,
  };
}

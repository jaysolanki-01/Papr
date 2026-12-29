"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePermission } from "@/lib/auth/guard";

export type TemplateContent = Record<string, unknown> & { items?: unknown[] };
export interface ProposalTemplate { id: string; name: string; content: TemplateContent }

/** Proposal-form fields that a template may hold. Client, dates and totals are never stored. */
const TEMPLATE_FIELDS = [
  "project_title", "project_description", "proposed_solution", "scope_of_work", "deliverables", "timeline",
  "pricing_scope_info", "payment_terms", "assumptions", "proposed_schedule", "conclusion",
  "terms_and_conditions", "additional_notes", "discount_type", "discount_value",
] as const;

export async function listProposalTemplates(): Promise<ProposalTemplate[]> {
  const profile = await requirePermission("proposals:create");
  const { data } = await createAdminClient()
    .from("proposal_templates")
    .select("id, name, content")
    .eq("company_id", profile.company_id)
    .order("name");
  return (data ?? []) as ProposalTemplate[];
}

export async function saveProposalTemplate(name: string, formJson: string): Promise<{ error?: string }> {
  const profile = await requirePermission("proposals:create");
  const clean = name?.trim();
  if (!clean || clean.length > 100) return { error: "Give the template a name (up to 100 characters)." };

  let form: Record<string, unknown>;
  try { form = JSON.parse(formJson); } catch { return { error: "Invalid form data." }; }

  const content: TemplateContent = {};
  for (const k of TEMPLATE_FIELDS) if (form[k] !== undefined) content[k] = form[k];
  content.items = Array.isArray(form.items) ? form.items : [];

  const { error } = await createAdminClient().from("proposal_templates").upsert(
    { company_id: profile.company_id, name: clean, content, created_by: profile.id },
    { onConflict: "company_id,name" }
  );
  if (error) return { error: "Could not save the template." };
  revalidatePath("/proposals/new");
  return {};
}

export async function deleteProposalTemplate(id: string): Promise<{ error?: string }> {
  const profile = await requirePermission("proposals:create");
  const { error } = await createAdminClient().from("proposal_templates").delete().eq("id", id).eq("company_id", profile.company_id);
  if (error) return { error: "Could not delete the template." };
  revalidatePath("/proposals/new");
  return {};
}

/** Saves the payment terms and terms & conditions as the defaults for every new proposal. */
export async function saveDefaultProposalTerms(input: { payment_terms?: string; terms_and_conditions?: string }): Promise<{ error?: string }> {
  const profile = await requirePermission("settings:documents");
  const update: Record<string, string | null> = {};
  if (input.payment_terms !== undefined) update.default_payment_terms = input.payment_terms.trim() || null;
  if (input.terms_and_conditions !== undefined) update.default_proposal_terms = input.terms_and_conditions.trim() || null;
  if (!Object.keys(update).length) return {};
  const { error } = await createAdminClient().from("company_settings").update(update).eq("company_id", profile.company_id);
  if (error) return { error: "Could not save the default terms." };
  revalidatePath("/proposals/new");
  revalidatePath("/settings/documents");
  return {};
}

/** The saved default terms, readable by anyone who can create proposals. */
export async function getProposalDefaults(): Promise<{ payment_terms: string; terms_and_conditions: string }> {
  const profile = await requirePermission("proposals:create");
  const { data } = await createAdminClient()
    .from("company_settings")
    .select("default_payment_terms, default_proposal_terms")
    .eq("company_id", profile.company_id)
    .single();
  return { payment_terms: data?.default_payment_terms ?? "", terms_and_conditions: data?.default_proposal_terms ?? "" };
}

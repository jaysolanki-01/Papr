"use server";

import { redirect } from "next/navigation";
import { revalidatePath, cacheTag, cacheLife, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getAuthenticatedProfile,
  requirePermission,
  requireRole,
} from "@/lib/auth/guard";
import { createNotification } from "@/app/actions/notifications";
import { hasPermission } from "@/lib/permissions/roles";
import {
  rupeesToPaise,
  calculatePercentage,
  calculateTax,
  calculateLineItemTotal,
} from "@/lib/calculations/money";
import type { Proposal, ProposalItem, UserRole } from "@/types";
import { decideSupply } from "@/lib/gst";
import { canDo, proposalContentProblem, IMPORT_STATUSES } from "@/lib/workflow/proposal-status";

/** Server-side check that a saved proposal still has line items and a real total. */
async function contentProblem(supabase: ReturnType<typeof createAdminClient>, proposalId: string, totalPaise: number) {
  const { data: items } = await supabase.from("proposal_items").select("is_optional").eq("proposal_id", proposalId);
  return proposalContentProblem(items ?? [], totalPaise);
}

export interface ProposalWithClient extends Omit<Proposal, "client"> {
  client: {
    client_name: string;
    company_name: string | null;
    email: string | null;
    phone: string | null;
  }[] | {
    client_name: string;
    company_name: string | null;
    email: string | null;
    phone: string | null;
  } | null;
}

export interface LineItemInput {
  service_id: string | null;
  service_name: string;
  description: string;
  quantity: number;
  unit: string;
  rate: number;
  discount_percent: number;
  tax_percent: number;
  is_optional: boolean;
  phase: string;
  hsn_sac: string;
}

function recalculateLineItem(item: LineItemInput) {
  const ratePaise = rupeesToPaise(item.rate);
  const grossPaise = Math.round(item.quantity * ratePaise);
  const discountAmountPaise = calculatePercentage(
    grossPaise,
    item.discount_percent
  );
  const taxableAmountPaise = grossPaise - discountAmountPaise;
  const taxAmountPaise = calculatePercentage(
    taxableAmountPaise,
    item.tax_percent
  );
  const totalPaise = taxableAmountPaise + taxAmountPaise;

  return {
    rate_paise: ratePaise,
    discount_amount_paise: discountAmountPaise,
    taxable_amount_paise: taxableAmountPaise,
    tax_amount_paise: taxAmountPaise,
    total_paise: totalPaise,
  };
}

function recalculateProposalTotals(
  items: LineItemInput[],
  discountType: string | null,
  discountValue: number
) {
  let subtotalPaise = 0;
  let taxAmountPaise = 0;

  for (const item of items) {
    if (item.is_optional) continue;
    const calc = recalculateLineItem(item);
    subtotalPaise += calc.taxable_amount_paise;
    taxAmountPaise += calc.tax_amount_paise;
  }

  let discountAmountPaise = 0;
  if (discountType === "percentage") {
    discountAmountPaise = calculatePercentage(subtotalPaise, discountValue);
  } else if (discountType === "fixed") {
    discountAmountPaise = rupeesToPaise(discountValue);
  }

  const totalPaise = subtotalPaise - discountAmountPaise + taxAmountPaise;

  return { subtotalPaise, discountAmountPaise, taxAmountPaise, totalPaise };
}

async function fetchProposalsList(
  companyId: string,
  createdBy: string | null
): Promise<ProposalWithClient[]> {
  "use cache";
  cacheTag(`proposals:${companyId}`);
  if (createdBy) cacheTag(`proposals:${companyId}:${createdBy}`);
  cacheLife("minutes");
  const admin = createAdminClient();
  let query = admin
    .from("proposals")
    .select("*, client:clients(client_name, company_name, email, phone)")
    .eq("company_id", companyId)
    .eq("is_deleted", false)
    .order("created_at", { ascending: false });
  if (createdBy) {
    query = query.eq("created_by", createdBy);
  }
  const { data, error } = await query;
  if (error) throw new Error("Failed to load proposals");
  return (data ?? []) as ProposalWithClient[];
}

export async function getProposals(): Promise<ProposalWithClient[]> {
  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;
  const createdBy = hasPermission(role, "proposals:view_all") ? null : profile.id;
  return fetchProposalsList(profile.company_id, createdBy);
}

async function fetchProposalById(companyId: string, id: string): Promise<ProposalWithClient | null> {
  "use cache";
  cacheTag(`proposal:${id}`);
  cacheTag(`proposals:${companyId}`);
  cacheLife("minutes");
  const admin = createAdminClient();
  const { data } = await admin
    .from("proposals")
    .select("*, client:clients(client_name, company_name, email, phone)")
    .eq("id", id)
    .eq("company_id", companyId)
    .single();
  return (data as ProposalWithClient) ?? null;
}

async function fetchProposalItemsById(id: string): Promise<ProposalItem[]> {
  "use cache";
  cacheTag(`proposal:${id}`);
  cacheLife("minutes");
  const admin = createAdminClient();
  const { data } = await admin
    .from("proposal_items")
    .select("*")
    .eq("proposal_id", id)
    .order("sort_order", { ascending: true });
  return (data ?? []) as ProposalItem[];
}

export async function getProposal(id: string): Promise<ProposalWithClient> {
  const profile = await getAuthenticatedProfile();
  const data = await fetchProposalById(profile.company_id, id);
  if (!data) redirect("/proposals");

  // Backfill proposal number if missing
  if (!data.proposal_number) {
    const supabase = createAdminClient();
    const { data: numResult } = await supabase.rpc("generate_document_number", {
      p_company_id: profile.company_id,
      p_document_type: "proposal",
      p_date: data.proposal_date || new Date().toISOString().split("T")[0],
    });
    if (numResult) {
      await supabase
        .from("proposals")
        .update({ proposal_number: numResult as string })
        .eq("id", id);
      data.proposal_number = numResult as string;
      revalidatePath("/proposals");
      revalidatePath(`/proposals/${id}`);
      updateTag(`proposals:${profile.company_id}`);
      updateTag(`proposal:${id}`);
    }
  }

  return data;
}

export async function getProposalItems(proposalId: string): Promise<ProposalItem[]> {
  await getAuthenticatedProfile();
  return fetchProposalItemsById(proposalId);
}

export async function createProposal(
  formJson: string
): Promise<{ error?: string; id?: string }> {
  const profile = await requirePermission("proposals:create");
  const supabase = createAdminClient();

  // Enforce plan limits before creating
  try {
    const { assertPlanLimit } = await import("@/lib/billing/limits");
    await assertPlanLimit(profile.company_id, "proposal");
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Plan limit reached." };
  }

  let parsed: {
    client_id: string;
    project_title: string;
    project_description: string;
    proposal_date: string;
    expiry_date: string;
    proposed_solution: string;
    scope_of_work: string;
    deliverables: string;
    timeline: string;
    pricing_scope_info: string;
    payment_terms: string;
    assumptions: string;
    proposed_schedule: string;
    conclusion: string;
    terms_and_conditions: string;
    additional_notes: string;
    discount_type: string;
    discount_value: number;
    items: LineItemInput[];
  };

  try {
    parsed = JSON.parse(formJson);
  } catch {
    return { error: "Invalid form data." };
  }

  if (!parsed.client_id) {
    return { error: "Client is required." };
  }
  if (!parsed.project_title?.trim()) {
    return { error: "Project title is required." };
  }
  if (!parsed.items?.length) {
    return { error: "At least one line item is required." };
  }
  if (!parsed.proposed_solution?.trim()) {
    return { error: "Proposed Solution is required." };
  }
  if (!parsed.pricing_scope_info?.trim()) {
    return { error: "Pricing & Scope Information is required." };
  }
  if (!parsed.payment_terms?.trim()) {
    return { error: "Payment Terms is required." };
  }
  if (!parsed.assumptions?.trim()) {
    return { error: "Assumptions is required." };
  }
  if (!parsed.proposed_schedule?.trim()) {
    return { error: "Proposed Schedule is required." };
  }
  if (!parsed.conclusion?.trim()) {
    return { error: "Conclusion is required." };
  }
  if (!parsed.terms_and_conditions?.trim()) {
    return { error: "Terms & Conditions is required." };
  }

  const nonOptionalItems = (parsed.items ?? []).filter((i: LineItemInput) => !i.is_optional);
  if (nonOptionalItems.length === 0) {
    return { error: "At least one non-optional line item is required." };
  }

  const totals = recalculateProposalTotals(
    parsed.items,
    parsed.discount_type || null,
    parsed.discount_value || 0
  );

  if (totals.totalPaise === 0) {
    return { error: "Proposal total cannot be ₹0. Add a rate to at least one line item." };
  }

  const { data: proposal, error } = await supabase
    .from("proposals")
    .insert({
      company_id: profile.company_id,
      client_id: parsed.client_id,
      project_title: parsed.project_title.trim(),
      project_description: parsed.project_description?.trim() || null,
      proposal_date: parsed.proposal_date || new Date().toISOString().split("T")[0],
      expiry_date: parsed.expiry_date || null,
      proposed_solution: parsed.proposed_solution?.trim() || null,
      scope_of_work: parsed.scope_of_work?.trim() || null,
      deliverables: parsed.deliverables?.trim() || null,
      timeline: parsed.timeline?.trim() || null,
      pricing_scope_info: parsed.pricing_scope_info?.trim() || null,
      payment_terms: parsed.payment_terms?.trim() || null,
      assumptions: parsed.assumptions?.trim() || null,
      proposed_schedule: parsed.proposed_schedule?.trim() || null,
      conclusion: parsed.conclusion?.trim() || null,
      terms_and_conditions: parsed.terms_and_conditions?.trim() || null,
      additional_notes: parsed.additional_notes?.trim() || null,
      discount_type: parsed.discount_type || null,
      discount_value: parsed.discount_value || 0,
      subtotal_paise: totals.subtotalPaise,
      discount_amount_paise: totals.discountAmountPaise,
      tax_amount_paise: totals.taxAmountPaise,
      total_paise: totals.totalPaise,
      status: "draft",
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (error || !proposal) {
    return { error: "Failed to create proposal." };
  }

  const itemRows = parsed.items.map((item, idx) => {
    const calc = recalculateLineItem(item);
    return {
      proposal_id: proposal.id,
      sort_order: idx + 1,
      service_id: item.service_id || null,
      service_name: item.service_name,
      description: item.description?.trim() || null,
      quantity: item.quantity,
      unit: item.unit || "unit",
      rate_paise: calc.rate_paise,
      discount_percent: item.discount_percent || 0,
      discount_amount_paise: calc.discount_amount_paise,
      taxable_amount_paise: calc.taxable_amount_paise,
      tax_percent: item.tax_percent || 0,
      tax_amount_paise: calc.tax_amount_paise,
      total_paise: calc.total_paise,
      is_optional: item.is_optional || false,
      phase: item.phase?.trim() || null,
      hsn_sac: item.hsn_sac?.trim() || null,
    };
  });

  const { error: itemsError } = await supabase.from("proposal_items").insert(itemRows);
  if (itemsError) {
    // Never leave a proposal with a total and no line items behind
    await supabase.from("proposals").delete().eq("id", proposal.id);
    return { error: "Could not save the line items, so nothing was created. Please check them and try again." };
  }

  // Generate proposal number immediately on creation
  const { data: numResult } = await supabase.rpc("generate_document_number", {
    p_company_id: profile.company_id,
    p_document_type: "proposal",
    p_date: parsed.proposal_date || new Date().toISOString().split("T")[0],
  });
  if (numResult) {
    await supabase
      .from("proposals")
      .update({ proposal_number: numResult as string })
      .eq("id", proposal.id);
  }

  revalidatePath("/proposals");
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return { id: proposal.id };
}

export async function updateProposal(
  id: string,
  formJson: string
): Promise<{ error?: string }> {
  const profile = await requirePermission("proposals:edit_draft");
  const supabase = createAdminClient();

  const { data: existing } = await supabase
    .from("proposals")
    .select("status")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (!existing) {
    return { error: "Proposal not found." };
  }

  if (existing.status !== "draft" && existing.status !== "changes_requested") {
    return { error: "Only draft or changes-requested proposals can be edited." };
  }

  let parsed: {
    client_id: string;
    project_title: string;
    project_description: string;
    proposal_date: string;
    expiry_date: string;
    proposed_solution: string;
    scope_of_work: string;
    deliverables: string;
    timeline: string;
    pricing_scope_info: string;
    payment_terms: string;
    assumptions: string;
    proposed_schedule: string;
    conclusion: string;
    terms_and_conditions: string;
    additional_notes: string;
    discount_type: string;
    discount_value: number;
    items: LineItemInput[];
  };

  try {
    parsed = JSON.parse(formJson);
  } catch {
    return { error: "Invalid form data." };
  }

  if (!parsed.client_id || !parsed.project_title?.trim() || !parsed.items?.length) {
    return { error: "Client, title, and at least one item are required." };
  }
  if (!parsed.proposed_solution?.trim()) return { error: "Proposed Solution is required." };
  if (!parsed.pricing_scope_info?.trim()) return { error: "Pricing & Scope Information is required." };
  if (!parsed.payment_terms?.trim()) return { error: "Payment Terms is required." };
  if (!parsed.assumptions?.trim()) return { error: "Assumptions is required." };
  if (!parsed.proposed_schedule?.trim()) return { error: "Proposed Schedule is required." };
  if (!parsed.conclusion?.trim()) return { error: "Conclusion is required." };
  if (!parsed.terms_and_conditions?.trim()) return { error: "Terms & Conditions is required." };

  const nonOptionalItemsU = (parsed.items ?? []).filter((i: LineItemInput) => !i.is_optional);
  if (nonOptionalItemsU.length === 0) {
    return { error: "At least one non-optional line item is required." };
  }

  const totals = recalculateProposalTotals(
    parsed.items,
    parsed.discount_type || null,
    parsed.discount_value || 0
  );

  if (totals.totalPaise === 0) {
    return { error: "Proposal total cannot be ₹0. Add a rate to at least one line item." };
  }

  const { error } = await supabase
    .from("proposals")
    .update({
      client_id: parsed.client_id,
      project_title: parsed.project_title.trim(),
      project_description: parsed.project_description?.trim() || null,
      proposal_date: parsed.proposal_date || new Date().toISOString().split("T")[0],
      expiry_date: parsed.expiry_date || null,
      proposed_solution: parsed.proposed_solution?.trim() || null,
      scope_of_work: parsed.scope_of_work?.trim() || null,
      deliverables: parsed.deliverables?.trim() || null,
      timeline: parsed.timeline?.trim() || null,
      pricing_scope_info: parsed.pricing_scope_info?.trim() || null,
      payment_terms: parsed.payment_terms?.trim() || null,
      assumptions: parsed.assumptions?.trim() || null,
      proposed_schedule: parsed.proposed_schedule?.trim() || null,
      conclusion: parsed.conclusion?.trim() || null,
      terms_and_conditions: parsed.terms_and_conditions?.trim() || null,
      additional_notes: parsed.additional_notes?.trim() || null,
      discount_type: parsed.discount_type || null,
      discount_value: parsed.discount_value || 0,
      subtotal_paise: totals.subtotalPaise,
      discount_amount_paise: totals.discountAmountPaise,
      tax_amount_paise: totals.taxAmountPaise,
      total_paise: totals.totalPaise,
      status: "draft",
    })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return { error: "Failed to update proposal." };
  }

  // Keep the old items so they can be put back if saving the new ones fails (no transaction available here)
  const { data: oldItems } = await supabase.from("proposal_items").select("*").eq("proposal_id", id);
  await supabase
    .from("proposal_items")
    .delete()
    .eq("proposal_id", id);

  const itemRows = parsed.items.map((item, idx) => {
    const calc = recalculateLineItem(item);
    return {
      proposal_id: id,
      sort_order: idx + 1,
      service_id: item.service_id || null,
      service_name: item.service_name,
      description: item.description?.trim() || null,
      quantity: item.quantity,
      unit: item.unit || "unit",
      rate_paise: calc.rate_paise,
      discount_percent: item.discount_percent || 0,
      discount_amount_paise: calc.discount_amount_paise,
      taxable_amount_paise: calc.taxable_amount_paise,
      tax_percent: item.tax_percent || 0,
      tax_amount_paise: calc.tax_amount_paise,
      total_paise: calc.total_paise,
      is_optional: item.is_optional || false,
      phase: item.phase?.trim() || null,
      hsn_sac: item.hsn_sac?.trim() || null,
    };
  });

  const { error: itemsError } = await supabase.from("proposal_items").insert(itemRows);
  if (itemsError) {
    if (oldItems?.length) {
      await supabase.from("proposal_items").insert(oldItems.map(({ id: _id, created_at: _c, ...rest }) => rest));
    }
    return { error: "Could not save the line items. Your previous items were kept." };
  }

  revalidatePath("/proposals");
  revalidatePath(`/proposals/${id}`);
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`proposal:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  redirect(`/proposals/${id}`);
}

export async function submitProposal(
  id: string
): Promise<{ error?: string }> {
  const profile = await requirePermission("proposals:submit");
  const supabase = createAdminClient();

  const { data: proposal } = await supabase
    .from("proposals")
    .select("status, company_id, project_title, total_paise")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (!proposal) {
    return { error: "Proposal not found." };
  }

  if (!canDo("submit", proposal.status)) {
    return { error: "Only draft or changes-requested proposals can be submitted." };
  }

  const problem = await contentProblem(supabase, id, Number(proposal.total_paise));
  if (problem) return { error: problem };

  const { error } = await supabase
    .from("proposals")
    .update({
      status: "pending_approval",
      submitted_by: profile.id,
      submitted_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return { error: "Failed to submit proposal." };
  }

  await supabase.from("proposal_approvals").insert({
    proposal_id: id,
    action: "submitted",
    performed_by: profile.id,
  });

  await createNotification({
    company_id: profile.company_id,
    type: "proposal_submitted",
    title: "Proposal submitted for approval",
    body: proposal.project_title,
    link: `/proposals/${id}`,
  });

  revalidatePath("/proposals");
  revalidatePath(`/proposals/${id}`);
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`proposal:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

export async function approveProposal(
  id: string
): Promise<{ error?: string }> {
  const profile = await requireRole("owner", "super_admin");
  const supabase = createAdminClient();

  const { data: proposal } = await supabase
    .from("proposals")
    .select("status, company_id, proposal_date, project_title, total_paise")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (!proposal) {
    return { error: "Proposal not found." };
  }

  if (!canDo("approve", proposal.status)) {
    return { error: "Only proposals that are pending approval can be approved. Submit the proposal for approval first." };
  }

  const approveProblem = await contentProblem(supabase, id, Number(proposal.total_paise));
  if (approveProblem) return { error: approveProblem };

  const { data: numResult } = await supabase.rpc("generate_document_number", {
    p_company_id: profile.company_id,
    p_document_type: "proposal",
    p_date: proposal.proposal_date,
  });

  const proposalNumber = numResult as string | null;

  const { error } = await supabase
    .from("proposals")
    .update({
      status: "approved",
      proposal_number: proposalNumber,
      approved_by: profile.id,
      approved_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return { error: "Failed to approve proposal." };
  }

  await supabase.from("proposal_approvals").insert({
    proposal_id: id,
    action: "approved",
    performed_by: profile.id,
  });

  await createNotification({
    company_id: profile.company_id,
    type: "proposal_approved",
    title: "Proposal approved",
    body: proposal.project_title,
    link: `/proposals/${id}`,
  });

  revalidatePath("/proposals");
  revalidatePath(`/proposals/${id}`);
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`proposal:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

export async function markProposalAccepted(
  id: string
): Promise<{ error?: string }> {
  const profile = await requireRole("owner", "super_admin");
  const supabase = createAdminClient();

  const { data: proposal } = await supabase
    .from("proposals")
    .select("status, project_title, company_id")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (!proposal) return { error: "Proposal not found." };

  if (!canDo("accept", proposal.status)) {
    return { error: "Only a proposal that has been sent to the client can be marked as accepted." };
  }

  const { error } = await supabase
    .from("proposals")
    .update({ status: "accepted", approved_at: new Date().toISOString() })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) return { error: "Failed to mark proposal as accepted." };

  await supabase.from("proposal_approvals").insert({
    proposal_id: id,
    action: "accepted",
    performed_by: profile.id,
  });

  revalidatePath("/proposals");
  revalidatePath(`/proposals/${id}`);
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`proposal:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

export async function rejectProposal(
  id: string,
  reason: string
): Promise<{ error?: string }> {
  const profile = await requireRole("owner", "super_admin");
  const supabase = createAdminClient();

  const { data: proposal } = await supabase
    .from("proposals")
    .select("status, project_title")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (!proposal || proposal.status !== "pending_approval") {
    return { error: "Only pending proposals can be rejected." };
  }

  const { error } = await supabase
    .from("proposals")
    .update({
      status: "rejected",
      rejection_reason: reason.trim() || null,
    })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return { error: "Failed to reject proposal." };
  }

  await supabase.from("proposal_approvals").insert({
    proposal_id: id,
    action: "rejected",
    performed_by: profile.id,
    comment: reason.trim() || null,
  });

  await createNotification({
    company_id: profile.company_id,
    type: "proposal_rejected",
    title: "Proposal rejected",
    body: proposal.project_title,
    link: `/proposals/${id}`,
  });

  revalidatePath("/proposals");
  revalidatePath(`/proposals/${id}`);
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`proposal:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

export async function requestChanges(
  id: string,
  changes: string
): Promise<{ error?: string }> {
  const profile = await requireRole("owner", "super_admin");
  const supabase = createAdminClient();

  const { data: proposal } = await supabase
    .from("proposals")
    .select("status")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (!proposal || proposal.status !== "pending_approval") {
    return { error: "Only pending proposals can have changes requested." };
  }

  const { error } = await supabase
    .from("proposals")
    .update({
      status: "changes_requested",
      requested_changes: changes.trim() || null,
    })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return { error: "Failed to request changes." };
  }

  await supabase.from("proposal_approvals").insert({
    proposal_id: id,
    action: "changes_requested",
    performed_by: profile.id,
    comment: changes.trim() || null,
  });

  revalidatePath("/proposals");
  revalidatePath(`/proposals/${id}`);
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`proposal:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

export async function markProposalSent(
  id: string
): Promise<{ error?: string }> {
  const profile = await requirePermission("proposals:mark_sent");
  const supabase = createAdminClient();

  const { data: proposal } = await supabase
    .from("proposals")
    .select("status")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (!proposal || proposal.status !== "approved") {
    return { error: "Only approved proposals can be marked as sent." };
  }

  const { error } = await supabase
    .from("proposals")
    .update({
      status: "sent",
      sent_by: profile.id,
      sent_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return { error: "Failed to mark proposal as sent." };
  }

  revalidatePath("/proposals");
  revalidatePath(`/proposals/${id}`);
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`proposal:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}


export async function convertProposalToInvoice(
  proposalId: string
): Promise<{ error?: string }> {
  const profile = await requirePermission("invoices:create");
  const supabase = createAdminClient();

  const { data: proposal } = await supabase
    .from("proposals")
    .select(
      "*, client:clients(client_name, billing_address, city, state, state_code, pincode, gstin)"
    )
    .eq("id", proposalId)
    .eq("company_id", profile.company_id)
    .single();

  if (!proposal) return { error: "Proposal not found." };

  if (proposal.status !== "accepted") {
    return { error: "Only accepted proposals can be converted to an invoice. The proposal must be approved, sent to the client, and accepted before converting." };
  }

  const { data: existing } = await supabase
    .from("invoices")
    .select("id")
    .eq("proposal_id", proposalId)
    .eq("company_id", profile.company_id)
    .maybeSingle();

  if (existing) {
    return { error: "An invoice already exists for this proposal." };
  }

  const { data: proposalItems } = await supabase
    .from("proposal_items")
    .select("*")
    .eq("proposal_id", proposalId)
    .eq("is_optional", false)
    .order("sort_order");

  if (!proposalItems || proposalItems.length === 0) {
    return { error: "No line items to convert (optional-only proposals cannot be converted)." };
  }

  const client = Array.isArray(proposal.client) ? proposal.client[0] : proposal.client;
  if (!client) return { error: "Client not found." };

  const { data: company } = await supabase
    .from("companies")
    .select("gstin, state_code")
    .eq("id", profile.company_id)
    .single();

  const isGstInvoice = !!(company?.gstin);
  let isInterstate = false;
  let placeOfSupply: string | null = null;
  if (isGstInvoice) {
    const supply = decideSupply({ supplierStateCode: company?.state_code, clientStateCode: client.state_code });
    if (!supply.ok) return { error: supply.error };
    isInterstate = supply.isInterstate;
    placeOfSupply = supply.place;
  }

  const clientAddress = [client.billing_address, client.city, client.state, client.pincode]
    .filter(Boolean)
    .join(", ");

  // Recalculate all amounts server-side from proposal items
  let subtotalPaise = 0;
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;
  let totalTaxPaise = 0;

  const itemRows: object[] = proposalItems.map((item, idx) => {
    const ratePaise = Number(item.rate_paise);
    const { discountPaise, taxablePaise } = calculateLineItemTotal(
      Number(item.quantity),
      ratePaise,
      Number(item.discount_percent)
    );
    const { cgstPaise: cg, sgstPaise: sg, igstPaise: ig, totalTaxPaise: tt } =
      calculateTax(taxablePaise, Number(item.tax_percent), isInterstate);
    const halfRate = Number(item.tax_percent) / 2;

    subtotalPaise += taxablePaise;
    cgstPaise += cg;
    sgstPaise += sg;
    igstPaise += ig;
    totalTaxPaise += tt;

    const description = item.description
      ? `${item.service_name}: ${item.description}`
      : item.service_name;

    return {
      sort_order: idx + 1,
      description,
      hsn_sac: item.hsn_sac || null,
      quantity: Number(item.quantity),
      unit: item.unit,
      rate_paise: ratePaise,
      discount_percent: Number(item.discount_percent),
      discount_amount_paise: discountPaise,
      taxable_amount_paise: taxablePaise,
      cgst_percent: isInterstate ? 0 : halfRate,
      cgst_amount_paise: cg,
      sgst_percent: isInterstate ? 0 : halfRate,
      sgst_amount_paise: sg,
      igst_percent: isInterstate ? Number(item.tax_percent) : 0,
      igst_amount_paise: ig,
      total_tax_paise: tt,
      total_paise: taxablePaise + tt,
    };
  });

  // Carry the proposal-level discount across so the invoice total matches the proposal (same model: taken off before tax is added back).
  const discountPaise = Math.min(Number(proposal.discount_amount_paise ?? 0), subtotalPaise);
  const taxableAfterDiscountPaise = subtotalPaise - discountPaise;
  const grandTotalPaise = taxableAfterDiscountPaise + totalTaxPaise;

  const { data: invoice, error: invoiceError } = await supabase
    .from("invoices")
    .insert({
      company_id: profile.company_id,
      client_id: proposal.client_id,
      proposal_id: proposalId,
      invoice_date: new Date().toISOString().slice(0, 10),
      invoice_type: "standard",
      is_gst_invoice: isGstInvoice,
      client_name_snapshot: client.client_name,
      client_address_snapshot: clientAddress || null,
      client_gstin_snapshot: client.gstin || null,
      supplier_gstin: company?.gstin || null,
      place_of_supply: placeOfSupply,
      is_interstate: isInterstate,
      subtotal_paise: subtotalPaise,
      discount_amount_paise: discountPaise,
      taxable_amount_paise: taxableAfterDiscountPaise,
      cgst_amount_paise: cgstPaise,
      sgst_amount_paise: sgstPaise,
      igst_amount_paise: igstPaise,
      total_tax_paise: totalTaxPaise,
      grand_total_paise: grandTotalPaise,
      amount_paid_paise: 0,
      outstanding_paise: grandTotalPaise,
      payment_terms: proposal.payment_terms || null,
      notes: proposal.additional_notes || null,
      status: "draft",
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (invoiceError || !invoice) {
    return { error: "Failed to create invoice." };
  }

  const { error: itemsError } = await supabase
    .from("invoice_items")
    .insert(itemRows.map((row) => ({ ...row, invoice_id: invoice.id })));

  if (itemsError) {
    await supabase.from("invoices").delete().eq("id", invoice.id);
    return { error: "Failed to create invoice items." };
  }

  revalidatePath("/invoices");
  revalidatePath(`/proposals/${proposalId}`);
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`proposal:${proposalId}`);
  updateTag(`dashboard:${profile.company_id}`);
  updateTag(`invoices:${profile.company_id}`);
  redirect(`/invoices/${invoice.id}`);
}

export async function sendProposalByEmail(
  proposalId: string
): Promise<{ success: boolean; error?: string }> {
  const profile = await getAuthenticatedProfile();

  const { getCompanySmtpConfig } = await import("@/app/actions/company");
  const { createTransporter, formatFrom } = await import("@/lib/email/transporter");
  const { buildProposalEmailHtml } = await import("@/lib/email/proposal-template");

  const smtpConfig = await getCompanySmtpConfig(profile.company_id);
  if (!smtpConfig) {
    return { success: false, error: "Email not configured. Go to Settings → Integrations to set up SMTP." };
  }

  const supabase = createAdminClient();

  const [proposalRes, companyRes] = await Promise.all([
    supabase
      .from("proposals")
      .select("*, client:clients(client_name, company_name, email, billing_address, city, state, pincode)")
      .eq("id", proposalId)
      .eq("company_id", profile.company_id)
      .single(),
    supabase
      .from("companies")
      .select("name, email, phone")
      .eq("id", profile.company_id)
      .single(),
  ]);

  if (!proposalRes.data) return { success: false, error: "Proposal not found." };

  const proposal = proposalRes.data;
  if (!canDo("send", proposal.status)) {
    return { success: false, error: "Only approved proposals can be sent. Submit it for approval and approve it first." };
  }
  const sendProblem = await contentProblem(supabase, proposalId, Number(proposal.total_paise));
  if (sendProblem) return { success: false, error: sendProblem };
  const rawClient = Array.isArray(proposal.client) ? proposal.client[0] : proposal.client;
  if (!rawClient?.email) {
    return { success: false, error: "Client has no email address on file." };
  }

  // Generate proposal number now if not yet assigned
  let proposalNumber = proposal.proposal_number as string | null;
  if (!proposalNumber) {
    const { data: numResult } = await supabase.rpc("generate_document_number", {
      p_company_id: profile.company_id,
      p_document_type: "proposal",
      p_date: proposal.proposal_date,
    });
    proposalNumber = (numResult as string | null) ?? null;
    if (proposalNumber) {
      await supabase.from("proposals").update({ proposal_number: proposalNumber }).eq("id", proposalId);
    }
  }

  // Ensure proposal has an approval token
  let approvalToken = (proposal as { approval_token?: string | null }).approval_token;
  if (!approvalToken) {
    const { data: tokenRes } = await supabase
      .from("proposals")
      .update({ approval_token: crypto.randomUUID() })
      .eq("id", proposalId)
      .select("approval_token")
      .single();
    approvalToken = tokenRes?.approval_token ?? null;
  }

  const clientName = rawClient.company_name || rawClient.client_name;
  const company = companyRes.data;
  const { formatCurrency } = await import("@/lib/calculations/money");
  const { formatDate } = await import("@/lib/utils/dates");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://app.paprnow.in";
  const pdfUrl = approvalToken
    ? `${appUrl}/api/proposals/${proposalId}/pdf?token=${approvalToken}`
    : `${appUrl}/api/proposals/${proposalId}/pdf`;
  const approvalUrl = approvalToken ? `${appUrl}/approve/${approvalToken}` : pdfUrl;

  const html = buildProposalEmailHtml({
    proposalNumber,
    clientName,
    companyName: company?.name ?? smtpConfig.fromName,
    companyEmail: company?.email ?? null,
    companyPhone: company?.phone ?? null,
    projectTitle: proposal.project_title,
    proposalDate: formatDate(proposal.proposal_date),
    expiryDate: proposal.expiry_date ? formatDate(proposal.expiry_date) : null,
    totalAmount: formatCurrency(proposal.total_paise),
    pdfUrl,
    approvalUrl,
  });

  try {
    const transporter = createTransporter(smtpConfig);
    const ref = proposalNumber ? `Proposal ${proposalNumber}` : "Proposal";
    await transporter.sendMail({
      from: formatFrom(smtpConfig),
      to: rawClient.email,
      subject: `${ref} — ${proposal.project_title}`,
      html,
    });

    // Mark as sent
    await supabase
      .from("proposals")
      .update({ status: "sent", sent_by: profile.id, sent_at: new Date().toISOString() })
      .eq("id", proposalId)
      .eq("status", "approved");

    revalidatePath(`/proposals/${proposalId}`);
    return { success: true };
  } catch (e: unknown) {
    console.error("Proposal email send failed:", e);
    return { success: false, error: "Failed to send email. Check your SMTP settings." };
  }
}

export async function cancelProposal(
  id: string
): Promise<{ error?: string }> {
  const profile = await requireRole("owner", "super_admin");
  const supabase = createAdminClient();

  const { error } = await supabase
    .from("proposals")
    .update({ status: "cancelled" })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) {
    return { error: "Failed to cancel proposal." };
  }

  revalidatePath("/proposals");
  revalidatePath(`/proposals/${id}`);
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`proposal:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

export async function deleteProposal(
  id: string
): Promise<{ error?: string }> {
  const profile = await requireRole("owner", "super_admin");
  const admin = createAdminClient();

  const { data: proposal } = await admin
    .from("proposals")
    .select("id")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .eq("is_deleted", false)
    .single();

  if (!proposal) return { error: "Proposal not found." };

  const { error } = await admin
    .from("proposals")
    .update({ is_deleted: true, deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) return { error: "Failed to move proposal to trash." };

  revalidatePath("/proposals");
  revalidatePath("/trash");
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`proposal:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  redirect("/proposals");
}

export async function restoreProposal(
  id: string
): Promise<{ error?: string }> {
  const profile = await requireRole("owner", "super_admin");
  const admin = createAdminClient();

  const { error } = await admin
    .from("proposals")
    .update({ is_deleted: false, deleted_at: null })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) return { error: "Failed to restore proposal." };

  revalidatePath("/proposals");
  revalidatePath("/trash");
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`proposal:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

export async function permanentlyDeleteProposal(
  id: string
): Promise<{ error?: string }> {
  const profile = await requireRole("owner", "super_admin");
  const admin = createAdminClient();

  const { error } = await admin
    .from("proposals")
    .delete()
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) return { error: "Failed to permanently delete proposal." };

  revalidatePath("/trash");
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

// ─── Import historical proposal ───────────────────────────────────────────────

export async function importProposal(input: {
  client_id: string | null;
  client_name: string;
  project_title: string;
  proposal_date: string;
  total_rupees: number;
  status: string;
  proposal_number: string;
  notes: string;
  source_pdf_path?: string;
}): Promise<{ error?: string; id?: string }> {
  const profile = await requirePermission("proposals:create");
  const admin = createAdminClient();

  if (!input.project_title?.trim()) return { error: "Project title is required." };
  if (!input.proposal_date) return { error: "Proposal date is required." };
  if (!(input.total_rupees > 0)) return { error: "The total must be above ₹0." };
  const importStatus = input.status || "accepted";
  if (!(IMPORT_STATUSES as readonly string[]).includes(importStatus)) {
    return { error: "Imported proposals can only be recorded as Sent or Accepted." };
  }

  let clientId = input.client_id;

  // Find or create client by name if no ID given
  if (!clientId && input.client_name?.trim()) {
    const { data: existing } = await admin
      .from("clients")
      .select("id")
      .eq("company_id", profile.company_id)
      .ilike("client_name", input.client_name.trim())
      .is("deleted_at", null)
      .limit(1)
      .single();

    if (existing) {
      clientId = existing.id;
    } else {
      const { data: newClient, error: ce } = await admin
        .from("clients")
        .insert({ company_id: profile.company_id, client_name: input.client_name.trim() })
        .select("id")
        .single();
      if (ce) return { error: "Failed to create client: " + ce.message };
      clientId = newClient.id;
    }
  }

  if (!clientId) return { error: "Client is required." };

  const totalPaise = Math.round((input.total_rupees || 0) * 100);
  const proposalNumber = input.proposal_number?.trim() || null;

  // Check for duplicate proposal number before inserting
  if (proposalNumber) {
    const { data: dup } = await admin
      .from("proposals")
      .select("id")
      .eq("company_id", profile.company_id)
      .eq("proposal_number", proposalNumber)
      .limit(1)
      .single();
    if (dup) return { error: `Proposal number ${proposalNumber} already exists.` };
  }


  const { data: proposal, error } = await admin
    .from("proposals")
    .insert({
      company_id: profile.company_id,
      client_id: clientId,
      project_title: input.project_title.trim(),
      proposal_date: input.proposal_date,
      status: importStatus,
      proposal_number: proposalNumber,
      additional_notes: input.notes?.trim() || null,
      subtotal_paise: totalPaise,
      tax_amount_paise: 0,
      discount_amount_paise: 0,
      total_paise: totalPaise,
      source_pdf_path: input.source_pdf_path ?? null,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  // If a proposal number was provided, sync the sequence counter
  if (proposalNumber) {
    const match = proposalNumber.match(/\/(\d{2}-\d{2})\/(\d+)$/);
    if (match) {
      const fy = match[1];
      const num = parseInt(match[2], 10);
      // Best-effort: update sequence if this number is ahead of the current counter
      const { data: seq } = await admin
        .from("document_sequences")
        .select("last_number")
        .eq("company_id", profile.company_id)
        .eq("document_type", "proposal")
        .eq("financial_year", fy)
        .single();
      if (!seq || seq.last_number < num) {
        await admin.rpc("set_document_sequence", {
          p_company_id: profile.company_id,
          p_document_type: "proposal",
          p_financial_year: fy,
          p_last_number: num,
        });
      }
    }
  }

  revalidatePath("/proposals");
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return { id: proposal.id };
}

export async function duplicateProposal(
  sourceId: string
): Promise<{ error?: string; id?: string }> {
  const profile = await requirePermission("proposals:create");
  const supabase = createAdminClient();

  const { data: src } = await supabase
    .from("proposals")
    .select("*")
    .eq("id", sourceId)
    .eq("company_id", profile.company_id)
    .eq("is_deleted", false)
    .single();
  if (!src) return { error: "Proposal not found." };

  const { data: srcItems } = await supabase
    .from("proposal_items")
    .select("*")
    .eq("proposal_id", sourceId)
    .order("sort_order");

  const today = new Date().toISOString().split("T")[0];

  const { data: newProposal, error } = await supabase
    .from("proposals")
    .insert({
      company_id: profile.company_id,
      client_id: src.client_id,
      project_title: `${src.project_title} (Copy)`,
      project_description: src.project_description,
      proposal_date: today,
      expiry_date: null,
      proposed_solution: src.proposed_solution,
      scope_of_work: src.scope_of_work,
      deliverables: src.deliverables,
      timeline: src.timeline,
      pricing_scope_info: src.pricing_scope_info,
      payment_terms: src.payment_terms,
      assumptions: src.assumptions,
      proposed_schedule: src.proposed_schedule,
      conclusion: src.conclusion,
      terms_and_conditions: src.terms_and_conditions,
      additional_notes: src.additional_notes,
      discount_type: src.discount_type,
      discount_value: src.discount_value,
      subtotal_paise: src.subtotal_paise,
      discount_amount_paise: src.discount_amount_paise,
      tax_amount_paise: src.tax_amount_paise,
      total_paise: src.total_paise,
      status: "draft",
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (error || !newProposal) return { error: "Failed to duplicate proposal." };

  if (srcItems && srcItems.length > 0) {
    const itemRows = srcItems.map((item: Record<string, unknown>) => ({
      proposal_id: newProposal.id,
      sort_order: item.sort_order,
      service_id: item.service_id,
      service_name: item.service_name,
      description: item.description,
      quantity: item.quantity,
      unit: item.unit,
      rate_paise: item.rate_paise,
      discount_percent: item.discount_percent,
      discount_amount_paise: item.discount_amount_paise,
      taxable_amount_paise: item.taxable_amount_paise,
      tax_percent: item.tax_percent,
      tax_amount_paise: item.tax_amount_paise,
      total_paise: item.total_paise,
      is_optional: item.is_optional,
      is_heading: item.is_heading,
      phase: item.phase,
      hsn_sac: item.hsn_sac,
    }));
    await supabase.from("proposal_items").insert(itemRows);
  }

  const { data: numResult } = await supabase.rpc("generate_document_number", {
    p_company_id: profile.company_id,
    p_document_type: "proposal",
    p_date: today,
  });
  if (numResult) {
    await supabase
      .from("proposals")
      .update({ proposal_number: numResult as string })
      .eq("id", newProposal.id);
  }

  revalidatePath("/proposals");
  updateTag(`proposals:${profile.company_id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return { id: newProposal.id };
}

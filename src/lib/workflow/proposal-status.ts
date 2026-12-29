/**
 * Proposal workflow: Draft > Pending Approval > Approved > Sent > Accepted > Invoice.
 * One place for the rules, used by every server action and by the client signing route.
 */
export type ProposalStatus =
  | "draft" | "pending_approval" | "approved" | "changes_requested"
  | "sent" | "accepted" | "rejected" | "expired" | "cancelled";

/** Which statuses each action may start from. */
export const PROPOSAL_RULES = {
  submit: ["draft", "changes_requested"],
  approve: ["pending_approval"],
  requestChanges: ["pending_approval"],
  reject: ["pending_approval"],
  send: ["approved", "sent"], // "sent" allows re-sending the email
  markSent: ["approved"],
  accept: ["sent"], // by the owner, or by the client's signature
  convert: ["accepted"],
  edit: ["draft", "changes_requested"],
} as const satisfies Record<string, readonly ProposalStatus[]>;

export type ProposalAction = keyof typeof PROPOSAL_RULES;

export const canDo = (action: ProposalAction, status: string): boolean =>
  (PROPOSAL_RULES[action] as readonly string[]).includes(status);

/** Statuses an imported (historic) proposal may be recorded as. Imported proposals have no line items. */
export const IMPORT_STATUSES = ["sent", "accepted"] as const;

export type ItemLike = { is_optional?: boolean | null };

/** A proposal may be submitted, approved, sent or converted only with at least one required line item and a total above zero. */
export function proposalContentProblem(items: readonly ItemLike[], totalPaise: number): string | null {
  if (!items.some((i) => !i.is_optional)) return "The proposal has no line items. Add at least one line item first.";
  if (!(totalPaise > 0)) return "The proposal total is ₹0. Add a rate to at least one line item.";
  return null;
}

import { createAdminClient } from "@/lib/supabase/admin";
import { PLANS, isPaidPlan } from "./plans";

type Resource = "invoice" | "proposal" | "user";

/** Throws a user-friendly error if the company is over their plan limit. */
export async function assertPlanLimit(
  companyId: string,
  resource: Resource
): Promise<void> {
  const admin = createAdminClient();

  const { data: company } = await admin
    .from("companies")
    .select("plan, plan_expires_at")
    .eq("id", companyId)
    .single();

  const plan = company?.plan ?? "trial";

  // Expired trial — block creation entirely, prompt to subscribe
  const isExpiredTrial =
    plan === "trial" &&
    company?.plan_expires_at != null &&
    new Date(company.plan_expires_at) < new Date();

  if (isExpiredTrial && resource !== "user") {
    throw new Error(
      "Your free trial has ended. Subscribe to a plan to continue creating invoices and proposals."
    );
  }

  // During active trial — apply pro limits (full access)
  const effectivePlan = plan === "trial" ? "pro" : plan;

  // Enterprise has no enforced limits
  if (effectivePlan === "enterprise") return;

  // Expired paid plan — apply solo limits
  const isExpiredPaid =
    isPaidPlan(plan) &&
    company?.plan_expires_at != null &&
    new Date(company.plan_expires_at) < new Date();

  const limitsFrom = isExpiredPaid ? "solo" : effectivePlan;
  if (!isPaidPlan(limitsFrom)) return; // safety

  const def = PLANS[limitsFrom];

  if (resource === "user") {
    const { count } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("is_active", true);

    if ((count ?? 0) >= def.users) {
      throw new Error(
        `Your ${def.name} plan allows ${def.users} user${def.users === 1 ? "" : "s"}. ` +
        `Upgrade to add more team members.`
      );
    }
    return;
  }

  // Count current calendar-month usage
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  if (resource === "invoice") {
    if (def.invoicesPerMonth === null) return;
    const { count } = await admin
      .from("invoices")
      .select("id", { count: "exact", head: true })
      .eq("company_id", companyId)
      .gte("created_at", monthStart);

    if ((count ?? 0) >= def.invoicesPerMonth) {
      throw new Error(
        `Your ${def.name} plan allows ${def.invoicesPerMonth} invoices per month. ` +
        `You've reached that limit. Upgrade or wait until next month.`
      );
    }
    return;
  }

  if (resource === "proposal") {
    if (def.proposalsPerMonth === null) return;
    const { count } = await admin
      .from("proposals")
      .select("id", { count: "exact", head: true })
      .eq("company_id", companyId)
      .gte("created_at", monthStart);

    if ((count ?? 0) >= def.proposalsPerMonth) {
      throw new Error(
        `Your ${def.name} plan allows ${def.proposalsPerMonth} proposals per month. ` +
        `You've reached that limit. Upgrade or wait until next month.`
      );
    }
  }
}

/** Plan limits and prices as shown on the billing page. Keep in step with src/app/(dashboard)/billing/page.tsx. */
export type PlanId = "solo" | "pro" | "business";
export interface PlanInfo { id: PlanId; name: string; monthlyRupees: number; users: number; invoicesPerMonth: number; proposalsPerMonth: number }

export const PLANS: PlanInfo[] = [
  { id: "solo", name: "Solo", monthlyRupees: 399, users: 1, invoicesPerMonth: 50, proposalsPerMonth: 20 },
  { id: "pro", name: "Pro", monthlyRupees: 799, users: 3, invoicesPerMonth: 200, proposalsPerMonth: 100 },
  { id: "business", name: "Business", monthlyRupees: 1499, users: 10, invoicesPerMonth: 500, proposalsPerMonth: Infinity },
];

export interface Usage { users: number; invoicesLast30Days: number; proposalsLast30Days: number }

/** Smallest plan that fits the usage, or null when even Business is too small (talk to us). */
export function recommendPlan(u: Usage): PlanInfo | null {
  return PLANS.find((p) => u.users <= p.users && u.invoicesLast30Days <= p.invoicesPerMonth && u.proposalsLast30Days <= p.proposalsPerMonth) ?? null;
}

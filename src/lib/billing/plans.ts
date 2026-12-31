// Single source of truth for plan definitions.
// Server-side only — never import this in a client component directly.

export type PlanId = "solo" | "pro" | "business";
export type Period = "monthly" | "yearly";

export interface PlanDef {
  id: PlanId;
  name: string;
  monthlyPaise: number;
  yearlyPaise: number;
  users: number;
  invoicesPerMonth: number;
  proposalsPerMonth: number | null; // null = unlimited
}

export const PLANS: Record<PlanId, PlanDef> = {
  solo: {
    id: "solo",
    name: "Solo",
    monthlyPaise: 39900,
    yearlyPaise: 399000,
    users: 1,
    invoicesPerMonth: 50,
    proposalsPerMonth: 20,
  },
  pro: {
    id: "pro",
    name: "Pro",
    monthlyPaise: 79900,
    yearlyPaise: 799000,
    users: 3,
    invoicesPerMonth: 200,
    proposalsPerMonth: 100,
  },
  business: {
    id: "business",
    name: "Business",
    monthlyPaise: 149900,
    yearlyPaise: 1499000,
    users: 10,
    invoicesPerMonth: 500,
    proposalsPerMonth: null,
  },
};

export const PLAN_IDS: PlanId[] = ["solo", "pro", "business"];

export const GST_RATE = 0.18;
export const SELLER_GSTIN = "24ABVCS4947F1ZT";
export const SELLER_STATE_CODE = "24"; // Gujarat
export const SAC_CODE = "997331";
export const SELLER_NAME = "Sarvopaya Private Limited";
export const SELLER_ADDRESS = "Ahmedabad, Gujarat, India";

/** All paid plans (excludes trial / enterprise) */
export function isPaidPlan(plan: string): plan is PlanId {
  return PLAN_IDS.includes(plan as PlanId);
}

export function getPlanPrice(planId: PlanId, period: Period): number {
  return period === "monthly" ? PLANS[planId].monthlyPaise : PLANS[planId].yearlyPaise;
}

export function calcGst(
  basePaise: number,
  isInterstate: boolean
): { cgst: number; sgst: number; igst: number; total: number } {
  const gst = Math.round(basePaise * GST_RATE);
  if (isInterstate) {
    return { cgst: 0, sgst: 0, igst: gst, total: gst };
  }
  const half = Math.round(gst / 2);
  return { cgst: half, sgst: gst - half, igst: 0, total: gst };
}

/** Returns the new expiry date for a subscription period starting from fromDate */
export function planExpiresAt(period: Period, fromDate: Date = new Date()): Date {
  const d = new Date(fromDate);
  if (period === "monthly") {
    d.setMonth(d.getMonth() + 1);
  } else {
    d.setFullYear(d.getFullYear() + 1);
  }
  return d;
}

/** Financial year string for invoice numbering, e.g. "26-27" */
export function financialYear(date: Date = new Date()): string {
  const month = date.getMonth() + 1; // 1-12
  const year = date.getFullYear();
  const fy1 = month >= 4 ? year : year - 1;
  const fy2 = fy1 + 1;
  return `${String(fy1).slice(-2)}-${String(fy2).slice(-2)}`;
}

export function formatPaise(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

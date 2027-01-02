import { Suspense } from "react";
import Link from "next/link";
import { Check, X, ChevronRight, AlertTriangle, Star } from "lucide-react";
import { getBillingStatus, getPaymentHistory } from "@/app/actions/billing";
import { PLANS, PLAN_IDS, formatPaise, type PlanId } from "@/lib/billing/plans";
import { TRIAL_DAYS } from "@/config/auth";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { createAdminClient } from "@/lib/supabase/admin";

const PLAN_FEATURES: Record<string, { text: string; included: boolean }[]> = {
  solo: [
    { text: "1 user", included: true },
    { text: "50 invoices/month", included: true },
    { text: "20 proposals/month", included: true },
    { text: "Client management", included: true },
    { text: "PDF generation", included: true },
    { text: "Basic reports", included: true },
    { text: "GST invoicing", included: false },
    { text: "Expense management", included: false },
  ],
  pro: [
    { text: "3 users", included: true },
    { text: "200 invoices/month", included: true },
    { text: "100 proposals/month", included: true },
    { text: "Client management", included: true },
    { text: "PDF generation", included: true },
    { text: "GST invoicing", included: true },
    { text: "Payment tracking", included: true },
    { text: "Expense management", included: true },
  ],
  business: [
    { text: "10 users", included: true },
    { text: "500 invoices/month", included: true },
    { text: "Unlimited proposals", included: true },
    { text: "All Pro features", included: true },
    { text: "Approval workflows", included: true },
    { text: "Advanced permissions", included: true },
    { text: "Team management", included: true },
    { text: "Financial reports", included: true },
  ],
};

async function BillingStatusBanner() {
  let status;
  try {
    status = await getBillingStatus();
  } catch {
    return null;
  }

  if (status.isTrial && !status.isExpired) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30 px-5 py-4 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
            {status.daysLeft > 0
              ? `Your free trial ends in ${status.daysLeft} day${status.daysLeft === 1 ? "" : "s"}.`
              : "Your free trial ends today."}
          </p>
          <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
            Pick a plan below to keep uninterrupted access.
          </p>
        </div>
      </div>
    );
  }

  if (status.isExpired) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-5 py-4 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-destructive mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-medium text-destructive">
            {status.isTrial ? "Your free trial has ended." : "Your plan has expired."}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Your data is safe. {status.isTrial ? "Subscribe to a plan to continue." : "Renew below to regain full access."}
          </p>
        </div>
      </div>
    );
  }

  if (status.isPaid && !status.isExpired) {
    const planName = PLANS[status.plan as PlanId]?.name ?? status.plan;
    const expiryDate = status.planExpiresAt
      ? new Date(status.planExpiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
      : null;
    return (
      <div className="rounded-xl border border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/30 px-5 py-4">
        <p className="text-sm font-medium text-green-800 dark:text-green-300">
          Active: {planName} ({status.planPeriod === "monthly" ? "Monthly" : "Annual"})
          {expiryDate && <span className="font-normal text-green-700 dark:text-green-400"> · Renews {expiryDate}</span>}
        </p>
        <div className="mt-2 grid grid-cols-3 gap-4 text-xs text-muted-foreground">
          <div>
            <span className="font-medium text-foreground">{status.usersUsed}</span>
            {status.usersLimit && <span> / {status.usersLimit} users</span>}
          </div>
          <div>
            <span className="font-medium text-foreground">{status.invoicesThisMonth}</span>
            {status.invoicesLimit && <span> / {status.invoicesLimit} inv this month</span>}
          </div>
          <div>
            <span className="font-medium text-foreground">{status.proposalsThisMonth}</span>
            {status.proposalsLimit !== null
              ? <span> / {status.proposalsLimit} prop this month</span>
              : <span> proposals (unlimited)</span>}
          </div>
        </div>
      </div>
    );
  }

  return null;
}

async function PaymentHistoryTable() {
  let history;
  try {
    history = await getPaymentHistory();
  } catch {
    return null;
  }
  if (history.length === 0) return null;

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold">Payment history</h2>
      <div className="rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Date</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Plan</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Amount</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Invoice</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {history.map((row) => (
              <tr key={row.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-4 py-3 text-muted-foreground">
                  {new Date(row.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </td>
                <td className="px-4 py-3 capitalize">
                  {row.plan} <span className="text-muted-foreground">({row.period})</span>
                </td>
                <td className="px-4 py-3 font-medium">{formatPaise(row.totalAmountPaise)}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                    row.status === "captured" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                    : row.status === "refunded" ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
                    : row.status === "failed" ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                    : "bg-muted text-muted-foreground"
                  }`}>
                    {row.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {row.invoiceNumber ? (
                    <Link
                      href={`/billing/invoice/${row.id}`}
                      className="inline-flex items-center gap-1 text-primary text-xs hover:underline"
                    >
                      {row.invoiceNumber} <ChevronRight className="h-3 w-3" />
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function getSignupIntent(): Promise<{ plan: PlanId | null; period: "monthly" | "yearly" | null }> {
  try {
    const profile = await getAuthenticatedProfile();
    const admin = createAdminClient();
    const { data } = await admin
      .from("companies")
      .select("signup_plan, signup_period, plan")
      .eq("id", profile.company_id)
      .single();
    // Only show preselection if user hasn't paid yet (still on trial)
    if (!data || data.plan !== "trial") return { plan: null, period: null };
    const p = data.signup_plan as PlanId | null;
    const period = data.signup_period as "monthly" | "yearly" | null;
    return { plan: p ?? null, period: period ?? null };
  } catch { return { plan: null, period: null }; }
}

export default async function BillingPage() {
  const signupIntent = await getSignupIntent();

  return (
    <div className="mx-auto max-w-5xl space-y-10 py-6 px-4">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Billing &amp; Plans</h1>
        <p className="text-muted-foreground text-sm">
          Every plan starts with a {TRIAL_DAYS}-day free trial. No auto-renewal — you pay when you choose to renew.
        </p>
      </div>

      {/* Live status banner */}
      <Suspense fallback={null}>
        <BillingStatusBanner />
      </Suspense>

      {/* Signup intent banner */}
      {signupIntent.plan && (
        <div className="rounded-xl border border-primary/40 bg-primary/5 px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="flex items-start gap-3">
            <Star className="h-5 w-5 text-primary mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium">
                You selected <span className="capitalize">{PLANS[signupIntent.plan].name}</span>
                {signupIntent.period ? ` (${signupIntent.period === "yearly" ? "Annual" : "Monthly"})` : ""} on the pricing page.
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Ready to subscribe? Click below to go straight to checkout.
              </p>
            </div>
          </div>
          <Link
            href={`/billing/checkout?plan=${signupIntent.plan}&period=${signupIntent.period ?? "monthly"}`}
            className="shrink-0 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors text-center"
          >
            Subscribe to {PLANS[signupIntent.plan].name}
          </Link>
        </div>
      )}

      {/* Plan cards */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Plans</h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {PLAN_IDS.map((id) => {
            const plan = PLANS[id];
            const isPopular = id === "pro";
            const isPreselected = id === signupIntent.plan;
            return (
              <div
                key={id}
                className={`relative flex flex-col rounded-xl border p-6 ${
                  isPreselected ? "border-primary bg-primary/5 shadow-lg ring-2 ring-primary"
                  : isPopular ? "border-primary bg-primary/5 shadow-lg"
                  : "border-border bg-card"
                }`}
              >
                {isPreselected && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-foreground whitespace-nowrap">
                    Your selection
                  </span>
                )}
                {!isPreselected && isPopular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-foreground whitespace-nowrap">
                    Most popular
                  </span>
                )}
                <div className="mb-4">
                  <h3 className="text-lg font-semibold">{plan.name}</h3>
                  <div className="mt-3">
                    <div className="flex items-end gap-1">
                      <span className="text-3xl font-bold">{formatPaise(plan.monthlyPaise)}</span>
                      <span className="mb-1 text-sm text-muted-foreground">/month</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatPaise(Math.round(plan.monthlyPaise * 1.18))}/month incl. 18% GST
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">or {formatPaise(plan.yearlyPaise)}/year · {formatPaise(Math.round(plan.yearlyPaise * 1.18))} incl. GST (2 months free)</p>
                  </div>
                </div>
                <ul className="mb-6 flex-1 space-y-2">
                  {PLAN_FEATURES[id]?.map((f) => (
                    <li key={f.text} className="flex items-start gap-2 text-sm">
                      {f.included
                        ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        : <X className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/40" />}
                      <span className={f.included ? "" : "text-muted-foreground/50"}>{f.text}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={`/billing/checkout?plan=${id}&period=${isPreselected && signupIntent.period ? signupIntent.period : "monthly"}`}
                  className={`block w-full rounded-lg px-4 py-2.5 text-sm font-medium text-center transition-colors ${
                    isPreselected || isPopular
                      ? "bg-primary text-primary-foreground hover:bg-primary/90"
                      : "border border-border bg-background hover:bg-muted"
                  }`}
                >
                  {isPreselected ? `Subscribe to ${plan.name}` : `Choose ${plan.name}`}
                </Link>
              </div>
            );
          })}
        </div>

        {/* Enterprise */}
        <div className="rounded-xl border border-border bg-card p-6 flex flex-col md:flex-row md:items-center gap-4 justify-between">
          <div>
            <h3 className="text-lg font-semibold">Enterprise</h3>
            <p className="text-sm text-muted-foreground">Custom user limits, integrations, and priority support.</p>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <span className="text-2xl font-bold">Custom</span>
            <a
              href="mailto:sam@paprnow.in?subject=Enterprise%20inquiry"
              className="rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-medium hover:bg-muted whitespace-nowrap transition-colors"
            >
              Talk to us
            </a>
          </div>
        </div>
      </div>

      {/* Payment history */}
      <Suspense fallback={null}>
        <PaymentHistoryTable />
      </Suspense>

      <p className="text-center text-xs text-muted-foreground">
        <Link href="/dashboard" className="underline underline-offset-2 hover:text-foreground">← Back to dashboard</Link>
      </p>
    </div>
  );
}

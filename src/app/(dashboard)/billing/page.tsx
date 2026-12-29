import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { getTrialStatus } from "@/app/actions/trial";
import { Check } from "lucide-react";
import Link from "next/link";

export const metadata = { title: "Billing & Plans" };

const PLANS = [
  {
    name: "Starter",
    price: "₹999",
    period: "/month",
    description: "For freelancers and solo consultants",
    features: [
      "Unlimited invoices & proposals",
      "GST-compliant PDFs",
      "1 user",
      "Email reminders",
      "Razorpay payment links",
    ],
    cta: "Get Starter",
    highlight: false,
  },
  {
    name: "Pro",
    price: "₹2,499",
    period: "/month",
    description: "For growing agencies and studios",
    features: [
      "Everything in Starter",
      "Up to 5 team members",
      "Recurring invoices",
      "Claude AI assistant",
      "Proposal e-signatures",
      "Priority support",
    ],
    cta: "Get Pro",
    highlight: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    description: "For large teams with custom needs",
    features: [
      "Everything in Pro",
      "Unlimited team members",
      "Custom integrations",
      "Dedicated account manager",
      "SLA & onboarding support",
    ],
    cta: "Contact us",
    highlight: false,
  },
];

export default async function BillingPage() {
  await getAuthenticatedProfile();
  const trial = await getTrialStatus().catch(() => null);

  return (
    <div className="mx-auto max-w-5xl space-y-10 py-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Choose your plan</h1>
        {trial?.isTrial && !trial.isExpired && (
          <p className="text-muted-foreground text-sm">
            You have <span className="font-medium text-foreground">{trial.daysLeft} day{trial.daysLeft !== 1 ? "s" : ""}</span> left in your free trial.
          </p>
        )}
        {trial?.isExpired && (
          <p className="text-sm text-destructive font-medium">
            Your trial has expired — upgrade to continue using Papr.
          </p>
        )}
      </div>

      {/* Plan cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {PLANS.map((plan) => (
          <div
            key={plan.name}
            className={`relative flex flex-col rounded-xl border p-6 ${
              plan.highlight
                ? "border-primary bg-primary/5 shadow-lg"
                : "border-border bg-card"
            }`}
          >
            {plan.highlight && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-foreground">
                Most popular
              </span>
            )}
            <div className="mb-4 space-y-1">
              <h2 className="text-lg font-semibold">{plan.name}</h2>
              <p className="text-xs text-muted-foreground">{plan.description}</p>
            </div>
            <div className="mb-6 flex items-end gap-1">
              <span className="text-3xl font-bold">{plan.price}</span>
              <span className="mb-1 text-sm text-muted-foreground">{plan.period}</span>
            </div>
            <ul className="mb-8 flex-1 space-y-2.5">
              {plan.features.map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <button
              className={`w-full rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                plan.highlight
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "border border-border bg-background hover:bg-muted"
              }`}
            >
              {plan.cta}
            </button>
          </div>
        ))}
      </div>

      {/* Footer note */}
      <p className="text-center text-xs text-muted-foreground">
        All plans include a 7-day free trial. No credit card required to start.{" "}
        <Link href="/dashboard" className="underline underline-offset-2 hover:text-foreground">
          Back to dashboard
        </Link>
      </p>
    </div>
  );
}

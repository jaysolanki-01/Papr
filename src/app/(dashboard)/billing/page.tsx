"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { getTrialStatus } from "@/app/actions/trial";
import type { TrialStatus } from "@/app/actions/trial";

const MONTHLY = {
  solo: 399,
  pro: 799,
  business: 1499,
};

const ANNUAL_MONTHLY = {
  solo: Math.round((399 * 10) / 12),   // ~332
  pro: Math.round((799 * 10) / 12),    // ~666
  business: Math.round((1499 * 10) / 12), // ~1249
};

const PLANS = [
  {
    id: "solo",
    name: "Solo",
    description: "For individuals and freelancers.",
    highlight: false,
    features: [
      { text: "1 user", included: true },
      { text: "50 invoices/month", included: true },
      { text: "20 proposals/month", included: true },
      { text: "Client management", included: true },
      { text: "PDF generation", included: true },
      { text: "Basic reports", included: true },
      { text: "GST and non-GST invoicing", included: false },
      { text: "Payment tracking", included: false },
      { text: "Expense management", included: false },
      { text: "Claude integration", included: true },
    ],
    cta: "Start free trial",
  },
  {
    id: "pro",
    name: "Pro",
    description: "For growing businesses that need full tracking.",
    highlight: true,
    features: [
      { text: "3 users", included: true },
      { text: "200 invoices/month", included: true },
      { text: "100 proposals/month", included: true },
      { text: "Client management", included: true },
      { text: "PDF generation", included: true },
      { text: "GST and non-GST invoicing", included: true },
      { text: "Payment tracking", included: true },
      { text: "Expense management", included: true },
      { text: "Advanced reports", included: true },
      { text: "Claude integration", included: true },
    ],
    cta: "Start free trial",
  },
  {
    id: "business",
    name: "Business",
    description: "For teams that need approvals and permissions.",
    highlight: false,
    features: [
      { text: "10 users", included: true },
      { text: "500 invoices/month", included: true },
      { text: "Unlimited proposals", included: true },
      { text: "Client management", included: true },
      { text: "GST and non-GST invoicing", included: true },
      { text: "Payment tracking", included: true },
      { text: "Expense management", included: true },
      { text: "Financial reports", included: true },
      { text: "Approval workflows", included: true },
      { text: "Advanced permissions", included: true },
      { text: "Team management", included: true },
      { text: "Claude integration", included: true },
    ],
    cta: "Start free trial",
  },
];

export default function BillingPage() {
  const [annual, setAnnual] = useState(false);
  const [trial, setTrial] = useState<TrialStatus | null>(null);

  useEffect(() => {
    getTrialStatus().then(setTrial).catch(() => null);
  }, []);

  function price(id: "solo" | "pro" | "business") {
    return annual ? ANNUAL_MONTHLY[id] : MONTHLY[id];
  }

  return (
    <div className="mx-auto max-w-5xl space-y-10 py-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Simple plans. Try everything first.</h1>
        <p className="text-muted-foreground text-sm max-w-lg mx-auto">
          Every plan starts with a 7-day free trial with full access. No credit card required.
          You choose a paid package after the trial.
        </p>
        {trial?.isTrial && !trial.isExpired && (
          <p className="text-sm font-medium text-primary">
            {trial.daysLeft} day{trial.daysLeft !== 1 ? "s" : ""} left in your free trial.
          </p>
        )}
        {trial?.isExpired && (
          <p className="text-sm font-medium text-destructive">
            Your trial has expired — pick a plan below to continue.
          </p>
        )}
      </div>

      {/* Monthly / Annual toggle */}
      <div className="flex items-center justify-center gap-3">
        <span className={`text-sm ${!annual ? "font-medium text-foreground" : "text-muted-foreground"}`}>Monthly</span>
        <button
          onClick={() => setAnnual(v => !v)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${annual ? "bg-primary" : "bg-muted"}`}
        >
          <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${annual ? "translate-x-6" : "translate-x-1"}`} />
        </button>
        <span className={`text-sm ${annual ? "font-medium text-foreground" : "text-muted-foreground"}`}>
          Annual <span className="ml-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">2 months free</span>
        </span>
      </div>
      {annual && (
        <p className="text-center text-xs text-muted-foreground -mt-6">
          Pay for 10 months, get 12 with annual billing
        </p>
      )}

      {/* Plan cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {PLANS.map((plan) => (
          <div
            key={plan.id}
            className={`relative flex flex-col rounded-xl border p-6 ${
              plan.highlight
                ? "border-primary bg-primary/5 shadow-lg"
                : "border-border bg-card"
            }`}
          >
            {plan.highlight && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-foreground whitespace-nowrap">
                Most popular
              </span>
            )}
            <div className="mb-4 space-y-1">
              <h2 className="text-lg font-semibold">{plan.name}</h2>
              <p className="text-xs text-muted-foreground">{plan.description}</p>
            </div>
            <div className="mb-1 flex items-end gap-1">
              <span className="text-3xl font-bold">₹{price(plan.id as "solo" | "pro" | "business").toLocaleString("en-IN")}</span>
              <span className="mb-1 text-sm text-muted-foreground">/month</span>
            </div>
            <p className="mb-6 text-xs text-muted-foreground">
              {annual ? "Billed annually" : "Billed monthly"}
            </p>
            <ul className="mb-8 flex-1 space-y-2">
              {plan.features.map((f) => (
                <li key={f.text} className="flex items-start gap-2 text-sm">
                  {f.included
                    ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    : <X className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/40" />}
                  <span className={f.included ? "" : "text-muted-foreground/50"}>{f.text}</span>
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
            <p className="mt-2 text-center text-xs text-muted-foreground">7-day free trial. No credit card required.</p>
          </div>
        ))}
      </div>

      {/* Enterprise */}
      <div className="rounded-xl border border-border bg-card p-6 flex flex-col md:flex-row md:items-center gap-4 justify-between">
        <div>
          <h2 className="text-lg font-semibold">Enterprise</h2>
          <p className="text-sm text-muted-foreground">Tailored to your organisation. Custom user limits, document limits, advanced access controls, custom integrations, and priority support.</p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <span className="text-2xl font-bold">Custom</span>
          <button className="rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-medium hover:bg-muted whitespace-nowrap">
            Talk to us
          </button>
        </div>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        <Link href="/dashboard" className="underline underline-offset-2 hover:text-foreground">← Back to dashboard</Link>
      </p>
    </div>
  );
}

"use client";

import Link from "next/link";
import { AlertTriangle, X } from "lucide-react";
import { useState } from "react";
import type { TrialStatus } from "@/app/actions/trial";

export function TrialBanner({ trial }: { trial: TrialStatus }) {
  const [dismissed, setDismissed] = useState(false);

  if (!trial.isTrial || dismissed) return null;

  if (trial.isExpired) {
    return (
      <div className="flex items-center gap-3 border-b border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span className="flex-1">
          Your 7-day trial has ended. Upgrade to keep sending invoices and proposals.{" "}
          <Link href="/billing" className="font-medium underline underline-offset-2">Upgrade now →</Link>
        </span>
      </div>
    );
  }

  const color = trial.daysLeft <= 2
    ? "border-amber-500/30 bg-amber-950/20 text-amber-400"
    : "border-border bg-muted/40 text-muted-foreground";

  return (
    <div className={`flex items-center gap-3 border-b px-4 py-2 text-xs ${color}`}>
      <span className="flex-1">
        {trial.daysLeft === 1
          ? "⚡ Trial ends tomorrow — "
          : `⚡ ${trial.daysLeft} days left in your free trial — `}
        <Link href="/billing" className="font-medium text-foreground hover:underline">Upgrade to Papr Pro</Link>
      </span>
      <button onClick={() => setDismissed(true)} className="shrink-0 opacity-60 hover:opacity-100">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

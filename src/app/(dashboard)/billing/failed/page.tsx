"use client";

import Link from "next/link";
import { XCircle } from "lucide-react";

export default function BillingFailedPage() {
  return (
    <div className="mx-auto max-w-md py-20 px-4 text-center space-y-6">
      <div className="flex justify-center">
        <XCircle className="h-16 w-16 text-destructive" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Payment unsuccessful</h1>
        <p className="text-muted-foreground text-sm">
          Your payment could not be processed. No money has been charged. Please try again.
        </p>
      </div>
      <div className="flex flex-col gap-3 pt-2">
        <Link
          href="/billing/checkout"
          className="rounded-xl bg-primary text-primary-foreground px-6 py-3 text-sm font-semibold hover:bg-primary/90 transition-colors"
        >
          Try again
        </Link>
        <Link
          href="/billing"
          className="rounded-xl border border-border bg-background px-6 py-3 text-sm font-medium hover:bg-muted transition-colors"
        >
          Back to billing
        </Link>
      </div>
    </div>
  );
}

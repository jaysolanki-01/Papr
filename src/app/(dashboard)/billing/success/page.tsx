"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle } from "lucide-react";

export default function BillingSuccessPage() {
  const searchParams = useSearchParams();
  const invoiceNumber = searchParams.get("invoice") ?? "";

  return (
    <div className="mx-auto max-w-md py-20 px-4 text-center space-y-6">
      <div className="flex justify-center">
        <CheckCircle className="h-16 w-16 text-green-500" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Payment successful!</h1>
        <p className="text-muted-foreground text-sm">
          Your Papr subscription is now active. We&apos;ve sent a confirmation and your GST invoice to your email.
        </p>
        {invoiceNumber && (
          <p className="text-xs text-muted-foreground">Invoice: <span className="font-mono">{invoiceNumber}</span></p>
        )}
      </div>
      <div className="flex flex-col gap-3 pt-2">
        <Link
          href="/dashboard"
          className="rounded-xl bg-primary text-primary-foreground px-6 py-3 text-sm font-semibold hover:bg-primary/90 transition-colors"
        >
          Go to dashboard
        </Link>
        <Link
          href="/billing"
          className="rounded-xl border border-border bg-background px-6 py-3 text-sm font-medium hover:bg-muted transition-colors"
        >
          View billing
        </Link>
      </div>
    </div>
  );
}

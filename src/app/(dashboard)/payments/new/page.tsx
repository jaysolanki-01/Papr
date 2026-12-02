import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth/guard";
import { getPayableInvoices } from "@/app/actions/payments";
import { PaymentForm } from "@/components/payments/payment-form";

export const instant = false;

export default async function RecordPaymentPage() {
  await connection();
  await requirePermission("payments:record");

  const invoices = await getPayableInvoices();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/payments"
          className="rounded-md p-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Record Payment
          </h1>
          <p className="text-sm text-muted-foreground">
            Record a payment against an invoice.
          </p>
        </div>
      </div>
      <PaymentForm invoices={invoices} />
    </div>
  );
}

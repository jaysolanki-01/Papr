import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import { getPayment, deletePayment } from "@/app/actions/payments";
import { formatCurrency } from "@/lib/calculations/money";
import { formatDate } from "@/lib/utils/dates";
import { DeletePaymentButton } from "@/components/payments/delete-payment-button";
import type { UserRole } from "@/types";
const methodLabels: Record<string, string> = {
  bank_transfer: "Bank Transfer",
  upi: "UPI",
  cash: "Cash",
  cheque: "Cheque",
  other: "Other",
};

export default async function PaymentDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;

  const payment = await getPayment(id);

  const resolveOne = <T,>(v: T[] | T | null | undefined): T | null =>
    !v ? null : Array.isArray(v) ? (v[0] ?? null) : v;
  const clientName = resolveOne(payment.client)?.client_name ?? resolveOne(payment.invoice)?.client_name_snapshot ?? "Unknown Client";
  const invoiceNumber = resolveOne(payment.invoice)?.invoice_number ?? "No invoice";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/payments"
            className="rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                Payment Details
              </h1>
              <Badge variant="outline">
                {methodLabels[payment.payment_method] ?? payment.payment_method}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {clientName} · {invoiceNumber}
            </p>
          </div>
        </div>
        {hasPermission(role, "payments:record") && (
          <DeletePaymentButton paymentId={id} />
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Amount</p>
            <p className="mt-1 text-lg font-semibold text-green-600 dark:text-green-400">
              {formatCurrency(payment.amount_paise)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Payment Date</p>
            <p className="mt-1 text-sm font-medium">
              {formatDate(payment.payment_date)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Method</p>
            <p className="mt-1 text-sm font-medium">
              {methodLabels[payment.payment_method] ?? payment.payment_method}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Payment Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Client</span>
            <span>{clientName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Invoice</span>
            <Link
              href={`/invoices/${payment.invoice_id}`}
              className="text-primary hover:underline"
            >
              {invoiceNumber}
            </Link>
          </div>
          {payment.transaction_id && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Transaction ID</span>
              <span className="font-mono text-xs">{payment.transaction_id}</span>
            </div>
          )}
          {payment.bank_reference && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Bank Reference</span>
              <span>{payment.bank_reference}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {payment.notes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm">{payment.notes}</p>
          </CardContent>
        </Card>
      )}

      <div className="text-xs text-muted-foreground">
        Recorded {formatDate(payment.created_at)}
      </div>
    </div>
  );
}

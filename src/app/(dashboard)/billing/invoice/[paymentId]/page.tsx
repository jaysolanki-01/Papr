import { notFound } from "next/navigation";
import { getSubscriptionInvoiceData } from "@/app/actions/billing";
import { formatPaise } from "@/lib/billing/plans";

interface PageProps {
  params: Promise<{ paymentId: string }>;
}

export default async function SubscriptionInvoicePage({ params }: PageProps) {
  const { paymentId } = await params;
  const inv = await getSubscriptionInvoiceData(paymentId);
  if (!inv) return notFound();

  const dateStr = new Date(inv.createdAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="mx-auto max-w-2xl py-8 px-4 print:py-0 print:px-0">
      <div className="rounded-xl border border-border bg-card p-8 print:border-none print:shadow-none space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xl font-bold">{inv.sellerName}</p>
            <p className="text-sm text-muted-foreground">{inv.sellerAddress}</p>
            <p className="text-sm text-muted-foreground">GSTIN: {inv.sellerGstin}</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-semibold">TAX INVOICE</p>
            <p className="text-sm font-mono">{inv.invoiceNumber}</p>
            <p className="text-sm text-muted-foreground">{dateStr}</p>
          </div>
        </div>

        <hr className="border-border" />

        {/* Buyer */}
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Bill To</p>
          <p className="font-medium">{inv.billingName}</p>
          <p className="text-sm text-muted-foreground whitespace-pre-line">{inv.billingAddress}</p>
          <p className="text-sm text-muted-foreground">{inv.billingState}</p>
          {inv.billingGstin && <p className="text-sm text-muted-foreground">GSTIN: {inv.billingGstin}</p>}
        </div>

        {/* Line items */}
        <div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left pb-2 font-medium">Description</th>
                <th className="text-right pb-2 font-medium">SAC</th>
                <th className="text-right pb-2 font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border/50">
                <td className="py-3">
                  <p>Papr {inv.planName} Subscription</p>
                  <p className="text-xs text-muted-foreground">{inv.period === "monthly" ? "Monthly" : "Annual"} plan</p>
                </td>
                <td className="py-3 text-right text-muted-foreground">{inv.sacCode}</td>
                <td className="py-3 text-right">{formatPaise(inv.basePaise)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* GST breakdown */}
        <div className="space-y-1.5 text-sm">
          {inv.isInterstate ? (
            <div className="flex justify-between text-muted-foreground">
              <span>IGST @ 18%</span>
              <span>{formatPaise(inv.igstPaise)}</span>
            </div>
          ) : (
            <>
              <div className="flex justify-between text-muted-foreground">
                <span>CGST @ 9%</span>
                <span>{formatPaise(inv.cgstPaise)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>SGST @ 9%</span>
                <span>{formatPaise(inv.sgstPaise)}</span>
              </div>
            </>
          )}
          <div className="flex justify-between font-semibold text-base pt-2 border-t border-border">
            <span>Total</span>
            <span>{formatPaise(inv.totalPaise)}</span>
          </div>
        </div>

        {/* Footer */}
        <div className="text-xs text-muted-foreground space-y-1 pt-4 border-t border-border">
          <p>This is a computer-generated invoice and does not require a signature.</p>
          <p>Payment received in full via Razorpay.</p>
        </div>
      </div>

      <div className="mt-6 flex gap-3 print:hidden">
        <button
          onClick={() => window.print()}
          className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
        >
          Print / Save as PDF
        </button>
      </div>
    </div>
  );
}

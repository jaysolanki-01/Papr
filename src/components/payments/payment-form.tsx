"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { recordPayment } from "@/app/actions/payments";
import { formatCurrency } from "@/lib/calculations/money";

interface PayableInvoice {
  id: string;
  invoice_number: string | null;
  client_name_snapshot: string;
  client_id: string;
  grand_total_paise: number;
  outstanding_paise: number;
}

interface PaymentFormProps {
  invoices: PayableInvoice[];
  preselectedInvoiceId?: string;
}

export function PaymentForm({
  invoices,
  preselectedInvoiceId,
}: PaymentFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const [invoiceId, setInvoiceId] = useState(preselectedInvoiceId ?? "");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [transactionId, setTransactionId] = useState("");
  const [bankReference, setBankReference] = useState("");
  const [notes, setNotes] = useState("");

  const selectedInvoice = invoices.find((inv) => inv.id === invoiceId);

  function handleSubmit() {
    if (!invoiceId) {
      setError("Please select an invoice.");
      return;
    }
    const amountNum = Number(amount);
    if (!amountNum || amountNum <= 0) {
      setError("Please enter a valid amount.");
      return;
    }

    const payload = {
      invoice_id: invoiceId,
      payment_date: paymentDate,
      amount: amountNum,
      payment_method: paymentMethod,
      transaction_id: transactionId || null,
      bank_reference: bankReference || null,
      notes: notes || null,
    };

    startTransition(async () => {
      const result = await recordPayment(JSON.stringify(payload));
      if (result.error) {
        setError(result.error);
      } else if (result.id) {
        router.push(`/payments/${result.id}`);
      }
    });
  }

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-destructive">{error}</p>}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invoice & Amount</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="invoice_id">Invoice *</Label>
            <select
              id="invoice_id"
              value={invoiceId}
              onChange={(e) => setInvoiceId(e.target.value)}
              className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
            >
              <option value="">Select invoice...</option>
              {invoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoice_number ?? "Draft"} — {inv.client_name_snapshot}{" "}
                  (Due: {formatCurrency(inv.outstanding_paise)})
                </option>
              ))}
            </select>
          </div>

          {selectedInvoice && (
            <div className="rounded-md border border-border bg-muted/30 p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Invoice Total</span>
                <span>{formatCurrency(selectedInvoice.grand_total_paise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Outstanding</span>
                <span className="font-medium">
                  {formatCurrency(selectedInvoice.outstanding_paise)}
                </span>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="amount">Amount (INR) *</Label>
              <Input
                id="amount"
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
              />
              {selectedInvoice && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-auto px-0 py-0.5 text-xs"
                  onClick={() =>
                    setAmount(
                      String(selectedInvoice.outstanding_paise / 100)
                    )
                  }
                >
                  Pay full outstanding
                </Button>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="payment_date">Payment Date *</Label>
              <Input
                id="payment_date"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Payment Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="payment_method">Payment Method *</Label>
              <select
                id="payment_method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
              >
                <option value="bank_transfer">Bank Transfer</option>
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="transaction_id">Transaction ID</Label>
              <Input
                id="transaction_id"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                placeholder="UPI ref / NEFT ref"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bank_reference">Bank Reference</Label>
            <Input
              id="bank_reference"
              value={bankReference}
              onChange={(e) => setBankReference(e.target.value)}
              placeholder="Cheque number, bank statement ref, etc."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Additional payment notes"
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button variant="outline" render={<Link href="/payments" />}>
          Cancel
        </Button>
        <Button onClick={handleSubmit} disabled={pending}>
          {pending ? "Recording..." : "Record Payment"}
        </Button>
      </div>
    </div>
  );
}

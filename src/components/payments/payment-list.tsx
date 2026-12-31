"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, Plus, Download } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/calculations/money";
import { formatDate } from "@/lib/utils/dates";
import { buildCsv, downloadCsv } from "@/lib/utils/csv";
import type { PaymentWithRelations } from "@/app/actions/payments";

// Supabase returns many-to-one joins as objects, one-to-many as arrays
function resolveOne<T>(val: T[] | T | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

const methodLabels: Record<string, string> = {
  bank_transfer: "Bank Transfer",
  upi: "UPI",
  cash: "Cash",
  cheque: "Cheque",
  other: "Other",
};

interface PaymentListProps {
  payments: PaymentWithRelations[];
  canRecord: boolean;
}

function exportPaymentsCsv(rows: PaymentWithRelations[]) {
  const headers = ["Date", "Client", "Invoice #", "Method", "Amount (₹)", "Transaction ID", "Notes"];
  const data = rows.map((p) => {
    const client = resolveOne(p.client);
    const invoice = resolveOne(p.invoice);
    const clientLabel = client
      ? (client as { client_name: string; company_name?: string | null }).company_name
        ? `${(client as { client_name: string; company_name: string }).client_name} (${(client as { client_name: string; company_name: string }).company_name})`
        : (client as { client_name: string }).client_name
      : (invoice as { client_name_snapshot?: string } | null)?.client_name_snapshot ?? "";
    return [
      p.payment_date,
      clientLabel,
      (invoice as { invoice_number?: string | null } | null)?.invoice_number ?? "",
      methodLabels[p.payment_method] ?? p.payment_method,
      (p.amount_paise / 100).toFixed(2),
      p.transaction_id ?? "",
      p.notes ?? "",
    ];
  });
  downloadCsv(buildCsv(headers, data), `payments-${new Date().toISOString().slice(0, 10)}.csv`);
}

export function PaymentList({ payments, canRecord }: PaymentListProps) {
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const filtered = payments.filter((p) => {
    if (methodFilter !== "all" && p.payment_method !== methodFilter) return false;
    if (dateFrom && p.payment_date < dateFrom) return false;
    if (dateTo && p.payment_date > dateTo) return false;

    if (search) {
      const term = search.toLowerCase();
      return (
        (resolveOne(p.client)?.client_name?.toLowerCase().includes(term) ?? false) ||
        (resolveOne(p.invoice)?.invoice_number?.toLowerCase().includes(term) ?? false) ||
        (p.transaction_id?.toLowerCase().includes(term) ?? false)
      );
    }

    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search payments..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="flex h-8 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
          >
            <option value="all">All methods</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="upi">UPI</option>
            <option value="cash">Cash</option>
            <option value="cheque">Cheque</option>
            <option value="other">Other</option>
          </select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportPaymentsCsv(filtered)}
            disabled={filtered.length === 0}
          >
            <Download className="mr-1 h-4 w-4" />
            Export CSV
          </Button>
          {canRecord && (
            <Button size="sm" render={<Link href="/payments/new" />}>
              <Plus className="mr-1 h-4 w-4" />
              Record Payment
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 text-sm">
        <span className="shrink-0 text-muted-foreground">Date:</span>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="min-w-0 flex-1 h-8 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:outline-none dark:bg-input/30"
        />
        <span className="shrink-0 text-muted-foreground">to</span>
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="min-w-0 flex-1 h-8 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:outline-none dark:bg-input/30"
        />
        {(dateFrom || dateTo) && (
          <button
            onClick={() => { setDateFrom(""); setDateTo(""); }}
            className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            Clear
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex h-48 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            {search || methodFilter !== "all" || dateFrom || dateTo ? (
              <p>No payments match your filters.</p>
            ) : (
              <>
                <p>No payments recorded yet.</p>
                {canRecord && (
                  <Button
                    variant="outline"
                    size="sm"
                    render={<Link href="/payments/new" />}
                  >
                    Record your first payment
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((payment) => (
            <Link
              key={payment.id}
              href={`/payments/${payment.id}`}
              className="flex items-center justify-between rounded-md border border-border p-4 transition-colors hover:bg-muted/50"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="min-w-0 truncate text-sm font-medium">
                    {resolveOne(payment.client)?.client_name ?? resolveOne(payment.invoice)?.client_name_snapshot ?? "Unknown Client"}
                  </p>
                  <Badge variant="outline" className="shrink-0">
                    {methodLabels[payment.payment_method] ?? payment.payment_method}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {resolveOne(payment.invoice)?.invoice_number ?? "No invoice"}
                  {" · "}
                  {formatDate(payment.payment_date)}
                  {payment.transaction_id && ` · ${payment.transaction_id}`}
                </p>
              </div>
              <div className="ml-4 text-right">
                <p className="text-sm font-medium text-green-600 dark:text-green-400">
                  +{formatCurrency(payment.amount_paise)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {filtered.length} payment{filtered.length !== 1 ? "s" : ""}
      </p>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Plus, Download, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/calculations/money";
import { formatDate } from "@/lib/utils/dates";
import { buildCsv, downloadCsv } from "@/lib/utils/csv";
import { deleteInvoice } from "@/app/actions/invoices";
import type { InvoiceWithClient } from "@/app/actions/invoices";

const statusColors: Record<
  string,
  "default" | "secondary" | "outline" | "destructive"
> = {
  draft: "secondary",
  issued: "default",
  partially_paid: "outline",
  paid: "default",
  overdue: "destructive",
  cancelled: "destructive",
};

interface InvoiceListProps {
  invoices: InvoiceWithClient[];
  canCreate: boolean;
  isOwner?: boolean;
}

export function InvoiceList({ invoices, canCreate, isOwner = false }: InvoiceListProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const filtered = invoices.filter((inv) => {
    if (statusFilter !== "all" && inv.status !== statusFilter) return false;
    if (dateFrom && inv.invoice_date < dateFrom) return false;
    if (dateTo && inv.invoice_date > dateTo) return false;

    if (search) {
      const term = search.toLowerCase();
      return (
        (inv.invoice_number?.toLowerCase().includes(term) ?? false) ||
        inv.client_name_snapshot.toLowerCase().includes(term)
      );
    }

    return true;
  });

  function handleDelete(id: string) {
    setDeletingId(id);
    startTransition(async () => {
      await deleteInvoice(id);
      setDeletingId(null);
      router.refresh();
    });
  }

  function handleExportCsv() {
    const headers = ["Invoice No", "Client", "Date", "Due Date", "GST Invoice", "Total (Rs)", "Paid (Rs)", "Outstanding (Rs)", "Status"];
    const rows = filtered.map((inv) => [
      inv.invoice_number ?? "Draft",
      inv.client_name_snapshot,
      formatDate(inv.invoice_date),
      inv.due_date ? formatDate(inv.due_date) : "",
      inv.is_gst_invoice ? "Yes" : "No",
      (inv.grand_total_paise / 100).toFixed(2),
      (inv.amount_paid_paise / 100).toFixed(2),
      (inv.outstanding_paise / 100).toFixed(2),
      inv.status.replace(/_/g, " "),
    ]);
    const datePart = dateFrom && dateTo
      ? `${dateFrom}-to-${dateTo}`
      : dateFrom
      ? `from-${dateFrom}`
      : dateTo
      ? `to-${dateTo}`
      : new Date().toISOString().slice(0, 10);
    downloadCsv(buildCsv(headers, rows), `invoices-${datePart}.csv`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search invoices..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex h-8 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="issued">Issued</option>
            <option value="partially_paid">Partially Paid</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
          >
            <Download className="mr-1 h-4 w-4" />
            Export CSV
          </Button>
          {canCreate && (
            <Button size="sm" render={<Link href="/invoices/new" />}>
              <Plus className="mr-1 h-4 w-4" />
              New Invoice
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
            {search || statusFilter !== "all" || dateFrom || dateTo ? (
              <p>No invoices match your filters.</p>
            ) : (
              <>
                <p>No invoices yet.</p>
                {canCreate && (
                  <Button
                    variant="outline"
                    size="sm"
                    render={<Link href="/invoices/new" />}
                  >
                    Create your first invoice
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((inv) => (
            <div
              key={inv.id}
              className="flex items-center rounded-md border border-border transition-colors hover:bg-muted/50"
            >
              <Link
                href={`/invoices/${inv.id}`}
                className="flex flex-1 items-center justify-between p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 truncate text-sm font-medium">
                      {inv.invoice_number ?? "Draft Invoice"}
                    </p>
                    <Badge
                      variant={statusColors[inv.status] ?? "secondary"}
                      className="shrink-0"
                    >
                      {inv.status.replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {inv.client_name_snapshot}
                    {" · "}
                    {formatDate(inv.invoice_date)}
                    {inv.is_gst_invoice && " · GST"}
                  </p>
                </div>
                <div className="ml-4 text-right">
                  <p className="text-sm font-medium">
                    {formatCurrency(inv.grand_total_paise)}
                  </p>
                  {inv.outstanding_paise > 0 &&
                    inv.status !== "draft" &&
                    inv.status !== "cancelled" && (
                      <p className="text-xs text-muted-foreground">
                        Due: {formatCurrency(inv.outstanding_paise)}
                      </p>
                    )}
                </div>
              </Link>
              {isOwner && (
                <button
                  onClick={() => handleDelete(inv.id)}
                  disabled={pending && deletingId === inv.id}
                  className="mr-2 shrink-0 rounded p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                  title="Move to Trash"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {filtered.length} invoice{filtered.length !== 1 ? "s" : ""}
      </p>
    </div>
  );
}

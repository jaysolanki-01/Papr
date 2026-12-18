"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, Plus, Archive, Download } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/calculations/money";
import { formatDate } from "@/lib/utils/dates";
import { buildCsv, downloadCsv } from "@/lib/utils/csv";
import { EXPENSE_CATEGORIES } from "@/lib/utils/constants";
import type { Expense } from "@/types";

interface ExpenseListProps {
  expenses: Expense[];
  canManage: boolean;
}

export function ExpenseList({ expenses, canManage }: ExpenseListProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const filtered = expenses.filter((e) => {
    if (categoryFilter !== "all" && e.category !== categoryFilter) return false;
    if (dateFrom && e.expense_date < dateFrom) return false;
    if (dateTo && e.expense_date > dateTo) return false;

    if (search) {
      const term = search.toLowerCase();
      return (
        e.expense_name.toLowerCase().includes(term) ||
        (e.vendor?.toLowerCase().includes(term) ?? false)
      );
    }

    return true;
  });

  const totalPaise = filtered.reduce((sum, e) => sum + e.amount_paise, 0);

  function handleExportCsv() {
    const headers = ["Expense Name", "Category", "Vendor", "Date", "Amount (Rs)", "GST (Rs)", "Total (Rs)", "Payment Method", "Notes"];
    const rows = filtered.map((e) => [
      e.expense_name,
      e.category,
      e.vendor,
      formatDate(e.expense_date),
      (e.amount_paise / 100).toFixed(2),
      (e.gst_amount_paise / 100).toFixed(2),
      ((e.amount_paise + e.gst_amount_paise) / 100).toFixed(2),
      e.payment_method,
      e.notes,
    ]);
    const datePart = dateFrom && dateTo
      ? `${dateFrom}-to-${dateTo}`
      : dateFrom
      ? `from-${dateFrom}`
      : dateTo
      ? `to-${dateTo}`
      : new Date().toISOString().slice(0, 10);
    downloadCsv(buildCsv(headers, rows), `expenses-${datePart}.csv`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search expenses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="flex h-8 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
          >
            <option value="all">All categories</option>
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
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
          {canManage && (
            <Button size="sm" render={<Link href="/expenses/new" />}>
              <Plus className="mr-1 h-4 w-4" />
              New Expense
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
            {search || categoryFilter !== "all" || dateFrom || dateTo ? (
              <p>No expenses match your filters.</p>
            ) : (
              <>
                <p>No expenses recorded yet.</p>
                {canManage && (
                  <Button
                    variant="outline"
                    size="sm"
                    render={<Link href="/expenses/new" />}
                  >
                    Record your first expense
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((expense) => (
            <Link
              key={expense.id}
              href={`/expenses/${expense.id}`}
              className="flex items-center justify-between rounded-md border border-border p-4 transition-colors hover:bg-muted/50"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium">
                    {expense.expense_name}
                  </p>
                  {expense.category && (
                    <Badge variant="outline" className="shrink-0">
                      {expense.category}
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {expense.vendor && `${expense.vendor} · `}
                  {formatDate(expense.expense_date)}
                </p>
              </div>
              <div className="ml-4 text-right">
                <p className="text-sm font-medium text-red-600 dark:text-red-400">
                  -{formatCurrency(expense.amount_paise)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {filtered.length} expense{filtered.length !== 1 ? "s" : ""}
        </span>
        <span>Total: {formatCurrency(totalPaise)}</span>
      </div>
    </div>
  );
}

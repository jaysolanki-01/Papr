"use client";

import { useTransition, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getFinancialReport,
  type FinancialReport,
} from "@/app/actions/reports";
import { formatCurrency } from "@/lib/calculations/money";

function getDefaultDateRange(): { from: string; to: string } {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const fyStart = month >= 4 ? year : year - 1;
  return {
    from: `${fyStart}-04-01`,
    to: now.toISOString().slice(0, 10),
  };
}

export function FinancialReportView() {
  const defaults = getDefaultDateRange();
  const [fromDate, setFromDate] = useState(defaults.from);
  const [toDate, setToDate] = useState(defaults.to);
  const [report, setReport] = useState<FinancialReport | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function handleGenerate() {
    startTransition(async () => {
      try {
        const data = await getFinancialReport(fromDate, toDate);
        setReport(data);
        setError("");
      } catch {
        setError("Failed to generate report. You may not have permission.");
      }
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Date Range</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="from_date">From</Label>
              <Input
                id="from_date"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="to_date">To</Label>
              <Input
                id="to_date"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </div>
            <Button onClick={handleGenerate} disabled={pending}>
              {pending ? "Generating..." : "Generate Report"}
            </Button>
          </div>
          {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      {report && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard
              title="Revenue"
              value={formatCurrency(report.revenue.totalPaidPaise)}
              subtitle={`${report.revenue.invoiceCount} invoices`}
              variant="green"
            />
            <SummaryCard
              title="Expenses"
              value={formatCurrency(report.expenses.totalExpensesPaise)}
              subtitle={`${report.expenses.expenseCount} expenses`}
              variant="red"
            />
            <SummaryCard
              title="Net Income"
              value={formatCurrency(report.netIncomePaise)}
              subtitle="Revenue minus expenses"
              variant={report.netIncomePaise >= 0 ? "green" : "red"}
            />
            <SummaryCard
              title="Outstanding"
              value={formatCurrency(report.revenue.totalOutstandingPaise)}
              subtitle={`${report.revenue.totalOverduePaise > 0 ? formatCurrency(report.revenue.totalOverduePaise) + " overdue" : "No overdue"}`}
              variant="amber"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Revenue Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <Row
                  label="Total Invoiced"
                  value={formatCurrency(report.revenue.totalInvoicedPaise)}
                />
                <Row
                  label="Total Collected"
                  value={formatCurrency(report.revenue.totalPaidPaise)}
                  valueClass="text-green-600 dark:text-green-400"
                />
                <Row
                  label="Outstanding"
                  value={formatCurrency(report.revenue.totalOutstandingPaise)}
                />
                <Row
                  label="Overdue"
                  value={formatCurrency(report.revenue.totalOverduePaise)}
                  valueClass="text-red-600 dark:text-red-400"
                />
                <div className="border-t pt-2">
                  <Row
                    label="Invoices Issued"
                    value={String(report.revenue.invoiceCount)}
                  />
                  <Row
                    label="Fully Paid"
                    value={String(report.revenue.paidCount)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Expenses by Category</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {report.expenses.byCategory.length === 0 ? (
                  <p className="text-muted-foreground">
                    No expenses in this period.
                  </p>
                ) : (
                  report.expenses.byCategory.map((cat) => (
                    <Row
                      key={cat.category}
                      label={`${cat.category} (${cat.count})`}
                      value={formatCurrency(cat.totalPaise)}
                    />
                  ))
                )}
                {report.expenses.totalGstClaimablePaise > 0 && (
                  <div className="border-t pt-2">
                    <Row
                      label="GST Claimable (ITC)"
                      value={formatCurrency(
                        report.expenses.totalGstClaimablePaise
                      )}
                      valueClass="text-blue-600 dark:text-blue-400"
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Proposals</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <Row
                  label="Total Proposals"
                  value={String(report.proposals.totalCount)}
                />
                <Row
                  label="Total Value"
                  value={formatCurrency(report.proposals.totalValuePaise)}
                />
                <Row
                  label="Accepted Value"
                  value={formatCurrency(report.proposals.acceptedValuePaise)}
                  valueClass="text-green-600 dark:text-green-400"
                />
                <div className="border-t pt-2">
                  <Row
                    label="Draft"
                    value={String(report.proposals.draftCount)}
                  />
                  <Row
                    label="Pending Approval"
                    value={String(report.proposals.pendingCount)}
                  />
                  <Row
                    label="Approved"
                    value={String(report.proposals.approvedCount)}
                  />
                  <Row
                    label="Sent"
                    value={String(report.proposals.sentCount)}
                  />
                  <Row
                    label="Accepted"
                    value={String(report.proposals.acceptedCount)}
                  />
                  <Row
                    label="Rejected"
                    value={String(report.proposals.rejectedCount)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Payments by Method
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <Row
                  label="Total Payments"
                  value={formatCurrency(report.payments.totalPaise)}
                  valueClass="text-green-600 dark:text-green-400"
                />
                <Row
                  label="Payment Count"
                  value={String(report.payments.count)}
                />
                {report.payments.byMethod.length > 0 && (
                  <div className="border-t pt-2">
                    {report.payments.byMethod.map((m) => (
                      <Row
                        key={m.method}
                        label={`${m.method.replace(/_/g, " ")} (${m.count})`}
                        value={formatCurrency(m.totalPaise)}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function SummaryCard({
  title,
  value,
  subtitle,
  variant,
}: {
  title: string;
  value: string;
  subtitle: string;
  variant: "green" | "red" | "amber";
}) {
  const colorClasses = {
    green: "text-green-600 dark:text-green-400",
    red: "text-red-600 dark:text-red-400",
    amber: "text-amber-600 dark:text-amber-400",
  };

  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-medium text-muted-foreground">{title}</p>
        <p className={`mt-1 text-lg font-semibold ${colorClasses[variant]}`}>
          {value}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
      </CardContent>
    </Card>
  );
}

function Row({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={valueClass ?? "font-medium"}>{value}</span>
    </div>
  );
}

"use client";

import { useTransition, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Download, FileText, FileJson, Printer } from "lucide-react";
import {
  getFinancialReport,
  type FinancialReport,
} from "@/app/actions/reports";
import { formatCurrency } from "@/lib/calculations/money";
import { buildCsv, downloadCsv } from "@/lib/utils/csv";

function paise(n: number) { return (n / 100).toFixed(2); }

function exportCsv(report: FinancialReport) {
  const sep = ["", ""];
  const rows: (string | number)[][] = [
    [`Financial Report: ${report.period.from} to ${report.period.to}`],
    [],
    ["SUMMARY"],
    ["Metric", "Amount (Rs)"],
    ["Revenue Collected", paise(report.revenue.totalPaidPaise)],
    ["Total Invoiced", paise(report.revenue.totalInvoicedPaise)],
    ["Outstanding", paise(report.revenue.totalOutstandingPaise)],
    ["Overdue", paise(report.revenue.totalOverduePaise)],
    ["Total Expenses", paise(report.expenses.totalExpensesPaise)],
    ["Net Income", paise(report.netIncomePaise)],
    [],
    ["REVENUE"],
    ["Metric", "Value"],
    ["Invoices Issued", report.revenue.invoiceCount],
    ["Fully Paid", report.revenue.paidCount],
    ["Total Invoiced (Rs)", paise(report.revenue.totalInvoicedPaise)],
    ["Total Collected (Rs)", paise(report.revenue.totalPaidPaise)],
    ["Outstanding (Rs)", paise(report.revenue.totalOutstandingPaise)],
    ["Overdue (Rs)", paise(report.revenue.totalOverduePaise)],
    [],
    ["EXPENSES BY CATEGORY"],
    ["Category", "Count", "Amount (Rs)"],
    ...report.expenses.byCategory.map((c) => [c.category, c.count, paise(c.totalPaise)]),
    ["Total", report.expenses.expenseCount, paise(report.expenses.totalExpensesPaise)],
    ...(report.expenses.totalGstClaimablePaise > 0
      ? [["GST Claimable (ITC)", "", paise(report.expenses.totalGstClaimablePaise)]]
      : []),
    [],
    ["PROPOSALS"],
    ["Status", "Count"],
    ["Draft", report.proposals.draftCount],
    ["Pending Approval", report.proposals.pendingCount],
    ["Approved", report.proposals.approvedCount],
    ["Sent", report.proposals.sentCount],
    ["Accepted", report.proposals.acceptedCount],
    ["Rejected", report.proposals.rejectedCount],
    ["Total", report.proposals.totalCount],
    ["Total Value (Rs)", paise(report.proposals.totalValuePaise)],
    ["Accepted Value (Rs)", paise(report.proposals.acceptedValuePaise)],
    [],
    ["PAYMENTS BY METHOD"],
    ["Method", "Count", "Amount (Rs)"],
    ...report.payments.byMethod.map((m) => [m.method.replace(/_/g, " "), m.count, paise(m.totalPaise)]),
    ["Total", report.payments.count, paise(report.payments.totalPaise)],
  ];
  const csv = rows.map((r) => r.map((v) => {
    const s = String(v);
    return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\r\n");
  downloadCsv(csv, `report-${report.period.from}-to-${report.period.to}.csv`);
}

function exportJson(report: FinancialReport) {
  const json = JSON.stringify({
    period: report.period,
    summary: {
      revenueCollectedRs: paise(report.revenue.totalPaidPaise),
      totalInvoicedRs: paise(report.revenue.totalInvoicedPaise),
      outstandingRs: paise(report.revenue.totalOutstandingPaise),
      overdueRs: paise(report.revenue.totalOverduePaise),
      totalExpensesRs: paise(report.expenses.totalExpensesPaise),
      netIncomeRs: paise(report.netIncomePaise),
    },
    revenue: {
      ...report.revenue,
      totalInvoicedRs: paise(report.revenue.totalInvoicedPaise),
      totalPaidRs: paise(report.revenue.totalPaidPaise),
      totalOutstandingRs: paise(report.revenue.totalOutstandingPaise),
      totalOverdueRs: paise(report.revenue.totalOverduePaise),
    },
    expenses: {
      totalExpensesRs: paise(report.expenses.totalExpensesPaise),
      gstClaimableRs: paise(report.expenses.totalGstClaimablePaise),
      count: report.expenses.expenseCount,
      byCategory: report.expenses.byCategory.map((c) => ({
        ...c,
        amountRs: paise(c.totalPaise),
      })),
    },
    proposals: report.proposals,
    payments: {
      totalRs: paise(report.payments.totalPaise),
      count: report.payments.count,
      byMethod: report.payments.byMethod.map((m) => ({
        ...m,
        amountRs: paise(m.totalPaise),
      })),
    },
  }, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `report-${report.period.from}-to-${report.period.to}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportPdf(report: FinancialReport) {
  const fmt = (n: number) => `₹${(n / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<title>Financial Report ${report.period.from} to ${report.period.to}</title>
<style>
  body{font-family:Arial,sans-serif;font-size:12px;color:#111;padding:32px;max-width:900px;margin:0 auto}
  h1{font-size:20px;margin-bottom:4px}
  h2{font-size:14px;margin:20px 0 6px;border-bottom:1px solid #ccc;padding-bottom:4px}
  .period{color:#555;font-size:12px;margin-bottom:24px}
  .summary{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:8px}
  .card{border:1px solid #ddd;border-radius:6px;padding:12px}
  .card-title{font-size:10px;color:#666;text-transform:uppercase;letter-spacing:.5px}
  .card-value{font-size:16px;font-weight:bold;margin:4px 0}
  .green{color:#16a34a}.red{color:#dc2626}.amber{color:#d97706}
  table{width:100%;border-collapse:collapse;margin-top:4px}
  th{text-align:left;font-size:11px;color:#555;padding:4px 8px;border-bottom:1px solid #ccc}
  td{padding:4px 8px;border-bottom:1px solid #eee}
  td:last-child,th:last-child{text-align:right}
  .total{font-weight:bold;border-top:2px solid #ccc}
  @media print{body{padding:0}}
</style></head><body>
<h1>Financial Report</h1>
<p class="period">${report.period.from} &mdash; ${report.period.to}</p>

<div class="summary">
  <div class="card"><div class="card-title">Revenue</div><div class="card-value green">${fmt(report.revenue.totalPaidPaise)}</div><div>${report.revenue.invoiceCount} invoice${report.revenue.invoiceCount !== 1 ? "s" : ""}</div></div>
  <div class="card"><div class="card-title">Expenses</div><div class="card-value red">${fmt(report.expenses.totalExpensesPaise)}</div><div>${report.expenses.expenseCount} expense${report.expenses.expenseCount !== 1 ? "s" : ""}</div></div>
  <div class="card"><div class="card-title">Net Income</div><div class="card-value ${report.netIncomePaise >= 0 ? "green" : "red"}">${fmt(report.netIncomePaise)}</div></div>
  <div class="card"><div class="card-title">Outstanding</div><div class="card-value amber">${fmt(report.revenue.totalOutstandingPaise)}</div><div>${report.revenue.totalOverduePaise > 0 ? fmt(report.revenue.totalOverduePaise) + " overdue" : "No overdue"}</div></div>
</div>

<h2>Revenue Breakdown</h2>
<table><tr><th>Metric</th><th>Value</th></tr>
<tr><td>Total Invoiced</td><td>${fmt(report.revenue.totalInvoicedPaise)}</td></tr>
<tr><td>Total Collected</td><td class="green">${fmt(report.revenue.totalPaidPaise)}</td></tr>
<tr><td>Outstanding</td><td>${fmt(report.revenue.totalOutstandingPaise)}</td></tr>
<tr><td>Overdue</td><td class="red">${fmt(report.revenue.totalOverduePaise)}</td></tr>
<tr><td>Invoices Issued</td><td>${report.revenue.invoiceCount}</td></tr>
<tr><td>Fully Paid</td><td>${report.revenue.paidCount}</td></tr></table>

<h2>Expenses by Category</h2>
<table><tr><th>Category</th><th>Count</th><th>Amount</th></tr>
${report.expenses.byCategory.map((c) => `<tr><td>${c.category}</td><td>${c.count}</td><td>${fmt(c.totalPaise)}</td></tr>`).join("")}
<tr class="total"><td>Total</td><td>${report.expenses.expenseCount}</td><td>${fmt(report.expenses.totalExpensesPaise)}</td></tr>
${report.expenses.totalGstClaimablePaise > 0 ? `<tr><td>GST Claimable (ITC)</td><td></td><td class="green">${fmt(report.expenses.totalGstClaimablePaise)}</td></tr>` : ""}
</table>

<h2>Proposals</h2>
<table><tr><th>Status</th><th>Count</th></tr>
<tr><td>Draft</td><td>${report.proposals.draftCount}</td></tr>
<tr><td>Pending Approval</td><td>${report.proposals.pendingCount}</td></tr>
<tr><td>Approved</td><td>${report.proposals.approvedCount}</td></tr>
<tr><td>Sent</td><td>${report.proposals.sentCount}</td></tr>
<tr><td>Accepted</td><td>${report.proposals.acceptedCount}</td></tr>
<tr><td>Rejected</td><td>${report.proposals.rejectedCount}</td></tr>
<tr class="total"><td>Total</td><td>${report.proposals.totalCount}</td></tr>
<tr><td>Total Value</td><td>${fmt(report.proposals.totalValuePaise)}</td></tr>
<tr><td>Accepted Value</td><td class="green">${fmt(report.proposals.acceptedValuePaise)}</td></tr></table>

<h2>Payments by Method</h2>
<table><tr><th>Method</th><th>Count</th><th>Amount</th></tr>
${report.payments.byMethod.map((m) => `<tr><td>${m.method.replace(/_/g, " ")}</td><td>${m.count}</td><td>${fmt(m.totalPaise)}</td></tr>`).join("")}
<tr class="total"><td>Total</td><td>${report.payments.count}</td><td>${fmt(report.payments.totalPaise)}</td></tr></table>

<script>window.onload=()=>window.print()</script>
</body></html>`;
  const win = window.open("", "_blank");
  if (win) { win.document.write(html); win.document.close(); }
}

function getDefaultDateRange(): { from: string; to: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  return {
    from: `${y}-${String(m).padStart(2, "0")}-01`,
    to: now.toISOString().slice(0, 10),
  };
}

function getPresets(): { label: string; from: string; to: string }[] {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const today = now.toISOString().slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, "0");

  const thisMonthFrom = `${y}-${pad(m)}-01`;

  const lmDate = new Date(y, m - 2, 1);
  const lmy = lmDate.getFullYear();
  const lmm = lmDate.getMonth() + 1;
  const lastMonthFrom = `${lmy}-${pad(lmm)}-01`;
  const lastMonthTo = new Date(y, m - 1, 0).toISOString().slice(0, 10);

  const qStart = Math.floor((m - 1) / 3) * 3 + 1;
  const thisQFrom = `${y}-${pad(qStart)}-01`;

  const fyStart = m >= 4 ? y : y - 1;
  const thisFYFrom = `${fyStart}-04-01`;
  const lastFYFrom = `${fyStart - 1}-04-01`;
  const lastFYTo = `${fyStart}-03-31`;

  return [
    { label: "This Month", from: thisMonthFrom, to: today },
    { label: "Last Month", from: lastMonthFrom, to: lastMonthTo },
    { label: "This Quarter", from: thisQFrom, to: today },
    { label: "This FY", from: thisFYFrom, to: today },
    { label: "Last FY", from: lastFYFrom, to: lastFYTo },
  ];
}

export function FinancialReportView() {
  const defaults = getDefaultDateRange();
  const presets = getPresets();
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
        <CardContent className="space-y-4">
          {/* Quick-select presets */}
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => { setFromDate(p.from); setToDate(p.to); }}
                className={`rounded-md border px-3 py-1 text-xs font-medium transition-colors ${
                  fromDate === p.from && toDate === p.to
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1 space-y-1.5">
                <Label htmlFor="from_date" className="text-xs">From</Label>
                <Input
                  id="from_date"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full min-w-0 text-sm"
                />
              </div>
              <span className="shrink-0 pb-2.5 text-sm text-muted-foreground">to</span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <Label htmlFor="to_date" className="text-xs">To</Label>
                <Input
                  id="to_date"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full min-w-0 text-sm"
                />
              </div>
            </div>
            <Button onClick={handleGenerate} disabled={pending} className="w-full sm:w-auto">
              {pending ? "Generating..." : "Generate Report"}
            </Button>
          </div>
          {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      {report && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
              <Download className="h-4 w-4" /> Export:
            </span>
            <Button variant="outline" size="sm" onClick={() => exportCsv(report)}>
              <FileText className="mr-1.5 h-3.5 w-3.5" />
              CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportJson(report)}>
              <FileJson className="mr-1.5 h-3.5 w-3.5" />
              JSON
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportPdf(report)}>
              <Printer className="mr-1.5 h-3.5 w-3.5" />
              PDF
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <SummaryCard
              title="Revenue"
              value={formatCurrency(report.revenue.totalPaidPaise)}
              subtitle={`${report.revenue.invoiceCount} invoice${report.revenue.invoiceCount !== 1 ? "s" : ""}`}
              variant="green"
            />
            <SummaryCard
              title="Expenses"
              value={formatCurrency(report.expenses.totalExpensesPaise)}
              subtitle={`${report.expenses.expenseCount} expense${report.expenses.expenseCount !== 1 ? "s" : ""}`}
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

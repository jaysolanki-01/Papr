"use server";

import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth/guard";

interface RevenueReport {
  totalInvoicedPaise: number;
  totalPaidPaise: number;
  totalOutstandingPaise: number;
  totalOverduePaise: number;
  invoiceCount: number;
  paidCount: number;
}

interface ExpenseReport {
  totalExpensesPaise: number;
  totalGstClaimablePaise: number;
  expenseCount: number;
  byCategory: { category: string; totalPaise: number; count: number }[];
}

interface ProposalReport {
  totalCount: number;
  draftCount: number;
  pendingCount: number;
  approvedCount: number;
  sentCount: number;
  acceptedCount: number;
  rejectedCount: number;
  cancelledCount: number;
  totalValuePaise: number;
  acceptedValuePaise: number;
}

interface PaymentReport {
  totalPaise: number;
  count: number;
  byMethod: { method: string; totalPaise: number; count: number }[];
}

export interface FinancialReport {
  revenue: RevenueReport;
  expenses: ExpenseReport;
  proposals: ProposalReport;
  payments: PaymentReport;
  netIncomePaise: number;
  period: { from: string; to: string };
}

export async function getFinancialReport(
  fromDate: string,
  toDate: string
): Promise<FinancialReport> {
  const profile = await requirePermission("reports:full");
  const supabase = await createClient();

  const [invoicesRes, expensesRes, proposalsRes, paymentsRes] =
    await Promise.all([
      supabase
        .from("invoices")
        .select(
          "status, grand_total_paise, amount_paid_paise, outstanding_paise"
        )
        .eq("company_id", profile.company_id)
        .eq("is_deleted", false)
        .gte("invoice_date", fromDate)
        .lte("invoice_date", toDate)
        .neq("status", "cancelled"),
      supabase
        .from("expenses")
        .select("amount_paise, gst_amount_paise, category")
        .eq("company_id", profile.company_id)
        .eq("is_archived", false)
        .gte("expense_date", fromDate)
        .lte("expense_date", toDate),
      supabase
        .from("proposals")
        .select("status, total_paise")
        .eq("company_id", profile.company_id)
        .eq("is_deleted", false)
        .gte("proposal_date", fromDate)
        .lte("proposal_date", toDate),
      supabase
        .from("payments")
        .select("amount_paise, payment_method")
        .eq("company_id", profile.company_id)
        .gte("payment_date", fromDate)
        .lte("payment_date", toDate),
    ]);

  const invoices = invoicesRes.data ?? [];
  const expenses = expensesRes.data ?? [];
  const proposals = proposalsRes.data ?? [];
  const payments = paymentsRes.data ?? [];

  const revenue: RevenueReport = {
    totalInvoicedPaise: invoices.reduce(
      (sum, inv) => sum + inv.grand_total_paise,
      0
    ),
    totalPaidPaise: invoices.reduce(
      (sum, inv) => sum + inv.amount_paid_paise,
      0
    ),
    totalOutstandingPaise: invoices.reduce(
      (sum, inv) => sum + inv.outstanding_paise,
      0
    ),
    totalOverduePaise: invoices
      .filter((inv) => inv.status === "overdue")
      .reduce((sum, inv) => sum + inv.outstanding_paise, 0),
    invoiceCount: invoices.length,
    paidCount: invoices.filter((inv) => inv.status === "paid").length,
  };

  const categoryMap = new Map<
    string,
    { totalPaise: number; count: number }
  >();
  let totalExpensesPaise = 0;
  let totalGstClaimablePaise = 0;

  for (const exp of expenses) {
    totalExpensesPaise += exp.amount_paise;
    totalGstClaimablePaise += exp.gst_amount_paise;
    const cat = exp.category || "Uncategorized";
    const existing = categoryMap.get(cat) ?? { totalPaise: 0, count: 0 };
    existing.totalPaise += exp.amount_paise;
    existing.count += 1;
    categoryMap.set(cat, existing);
  }

  const byCategory = Array.from(categoryMap.entries())
    .map(([category, data]) => ({ category, ...data }))
    .sort((a, b) => b.totalPaise - a.totalPaise);

  const expenseReport: ExpenseReport = {
    totalExpensesPaise,
    totalGstClaimablePaise,
    expenseCount: expenses.length,
    byCategory,
  };

  const proposalReport: ProposalReport = {
    totalCount: proposals.length,
    draftCount: proposals.filter((p) => p.status === "draft").length,
    pendingCount: proposals.filter((p) => p.status === "pending_approval")
      .length,
    approvedCount: proposals.filter((p) => p.status === "approved").length,
    sentCount: proposals.filter((p) => p.status === "sent").length,
    acceptedCount: proposals.filter((p) => p.status === "accepted").length,
    rejectedCount: proposals.filter((p) => p.status === "rejected").length,
    cancelledCount: proposals.filter((p) => p.status === "cancelled").length,
    totalValuePaise: proposals.reduce((sum, p) => sum + p.total_paise, 0),
    acceptedValuePaise: proposals
      .filter((p) => p.status === "accepted")
      .reduce((sum, p) => sum + p.total_paise, 0),
  };

  const methodMap = new Map<
    string,
    { totalPaise: number; count: number }
  >();
  let totalPaymentsPaise = 0;

  for (const pay of payments) {
    totalPaymentsPaise += pay.amount_paise;
    const method = pay.payment_method || "other";
    const existing = methodMap.get(method) ?? { totalPaise: 0, count: 0 };
    existing.totalPaise += pay.amount_paise;
    existing.count += 1;
    methodMap.set(method, existing);
  }

  const byMethod = Array.from(methodMap.entries())
    .map(([method, data]) => ({ method, ...data }))
    .sort((a, b) => b.totalPaise - a.totalPaise);

  const paymentReport: PaymentReport = {
    totalPaise: totalPaymentsPaise,
    count: payments.length,
    byMethod,
  };

  const netIncomePaise = revenue.totalPaidPaise - totalExpensesPaise;

  return {
    revenue,
    expenses: expenseReport,
    proposals: proposalReport,
    payments: paymentReport,
    netIncomePaise,
    period: { from: fromDate, to: toDate },
  };
}

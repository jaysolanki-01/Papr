import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createTransporter, formatFrom } from "@/lib/email/transporter";
import { buildMonthlyReportHtml } from "@/lib/email/report-template";
import { decrypt } from "@/lib/crypto/encrypt";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://app.paprnow.in";

function isLastDayOfMonth(): boolean {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow.getDate() === 1;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isLastDayOfMonth()) {
    return NextResponse.json({ skipped: true, reason: "Not the last day of the month" });
  }

  const admin = createAdminClient();
  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString();
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59).toISOString();
  const monthStartDate = monthStart.slice(0, 10);
  const monthEndDate = monthEnd.slice(0, 10);
  const monthLabel = today.toLocaleString("en-IN", { month: "long", year: "numeric" });

  // All companies with SMTP configured
  const { data: settings } = await admin
    .from("company_settings")
    .select("company_id,smtp_host,smtp_port,smtp_user,smtp_pass,smtp_from_name,smtp_from_email");

  const configured = (settings ?? []).filter(
    (s) => s.smtp_host && s.smtp_user && s.smtp_pass
  );

  if (!configured.length) {
    return NextResponse.json({ sent: 0, reason: "No companies with SMTP configured" });
  }

  const companyIds = configured.map((s) => s.company_id);

  // Owner profiles for each company
  const { data: owners } = await admin
    .from("profiles")
    .select("company_id,email,full_name")
    .eq("role", "owner")
    .in("company_id", companyIds);

  // Company names
  const { data: companies } = await admin
    .from("companies")
    .select("id,name")
    .in("id", companyIds);

  let sent = 0;
  let errors = 0;

  for (const smtp of configured) {
    const owner = owners?.find((o) => o.company_id === smtp.company_id);
    if (!owner?.email) continue;

    const company = companies?.find((c) => c.id === smtp.company_id);
    const companyName = company?.name ?? "Your Company";

    try {
      // Fetch all stats for this company in parallel
      const [
        invoicesResult,
        paymentsResult,
        proposalsResult,
        { count: newClients },
        allOutstandingResult,
      ] = await Promise.all([
        // Invoices created this month
        admin
          .from("invoices")
          .select("status,grand_total_paise")
          .eq("company_id", smtp.company_id)
          .gte("created_at", monthStart)
          .lte("created_at", monthEnd),
        // Payments received this month
        admin
          .from("payments")
          .select("amount_paise")
          .eq("company_id", smtp.company_id)
          .gte("payment_date", monthStartDate)
          .lte("payment_date", monthEndDate),
        // Proposals created this month
        admin
          .from("proposals")
          .select("status")
          .eq("company_id", smtp.company_id)
          .gte("created_at", monthStart)
          .lte("created_at", monthEnd),
        // New clients this month
        admin
          .from("clients")
          .select("*", { count: "exact", head: true })
          .eq("company_id", smtp.company_id)
          .gte("created_at", monthStart)
          .lte("created_at", monthEnd),
        // Total outstanding across all active invoices
        admin
          .from("invoices")
          .select("outstanding_paise")
          .eq("company_id", smtp.company_id)
          .not("status", "in", '("paid","cancelled")'),
      ]);

      const invoices = invoicesResult.data ?? [];
      const payments = paymentsResult.data ?? [];
      const proposals = proposalsResult.data ?? [];
      const allOutstanding = allOutstandingResult.data ?? [];

      const invoicedPaise = invoices.reduce((s, i) => s + (i.grand_total_paise ?? 0), 0);
      const collectedPaise = payments.reduce((s, p) => s + (p.amount_paise ?? 0), 0);
      const outstandingPaise = allOutstanding.reduce((s, i) => s + (i.outstanding_paise ?? 0), 0);

      const html = buildMonthlyReportHtml({
        monthLabel,
        companyName,
        ownerName: owner.full_name ?? "there",
        appUrl: APP_URL,
        invoicedPaise,
        collectedPaise,
        outstandingPaise,
        invoicesIssued: invoices.length,
        invoicesPaid: invoices.filter((i) => i.status === "paid").length,
        invoicesOverdue: invoices.filter((i) => i.status === "overdue").length,
        proposalsCreated: proposals.length,
        proposalsAccepted: proposals.filter((p) => p.status === "accepted").length,
        newClients: newClients ?? 0,
      });

      const smtpPass = decrypt(smtp.smtp_pass!);
      const transporter = createTransporter({
        host: smtp.smtp_host!,
        port: smtp.smtp_port ?? 465,
        user: smtp.smtp_user!,
        pass: smtpPass,
        fromName: smtp.smtp_from_name ?? smtp.smtp_user!,
        fromEmail: smtp.smtp_from_email ?? smtp.smtp_user!,
      });

      await transporter.sendMail({
        from: formatFrom({
          host: smtp.smtp_host!,
          port: smtp.smtp_port ?? 465,
          user: smtp.smtp_user!,
          pass: smtpPass,
          fromName: smtp.smtp_from_name ?? smtp.smtp_user!,
          fromEmail: smtp.smtp_from_email ?? smtp.smtp_user!,
        }),
        to: owner.email,
        subject: `${companyName} — Monthly Report for ${monthLabel}`,
        html,
      });

      sent++;
    } catch {
      errors++;
    }
  }

  return NextResponse.json({ ok: true, sent, errors, month: monthLabel });
}

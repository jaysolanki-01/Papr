import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createTransporter, formatFrom } from "@/lib/email/transporter";
import { decrypt } from "@/lib/crypto/encrypt";
import {
  buildProposalReminderHtml,
  buildInvoiceReminderHtml,
} from "@/lib/email/reminder-template";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://app.paprnow.in";

function fmt(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function daysDiff(isoDate: string): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const d = new Date(isoDate);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - now.getTime()) / 86_400_000);
}

type CompanyConfig = {
  smtp: {
    host: string;
    port: number;
    user: string;
    pass: string;
    fromName: string;
    fromEmail: string;
  } | null;
  company: { name: string; email: string | null; phone: string | null };
  upiId: string | null;
  remindersEnabled: boolean;
  reminderDaysBefore: number;
  reminderOverdueDays: number[];
};

type SmtpConfigCache = Map<string, CompanyConfig>;

export async function GET(req: NextRequest): Promise<NextResponse> {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const smtpCache: SmtpConfigCache = new Map();

  async function getCompanyConfig(companyId: string): Promise<CompanyConfig> {
    if (smtpCache.has(companyId)) return smtpCache.get(companyId)!;

    const { data: settings } = await admin
      .from("company_settings")
      .select(
        "smtp_host,smtp_port,smtp_user,smtp_pass,smtp_from_name,smtp_from_email,bank_upi_id,reminders_enabled,reminder_days_before,reminder_overdue_days"
      )
      .eq("company_id", companyId)
      .single();

    const { data: company } = await admin
      .from("companies")
      .select("name,email,phone")
      .eq("id", companyId)
      .single();

    const smtp =
      settings?.smtp_host && settings?.smtp_user && settings?.smtp_pass
        ? {
            host: settings.smtp_host,
            port: settings.smtp_port ?? 465,
            user: settings.smtp_user,
            pass: decrypt(settings.smtp_pass),
            fromName: settings.smtp_from_name ?? settings.smtp_user,
            fromEmail: settings.smtp_from_email ?? settings.smtp_user,
          }
        : null;

    const cfg: CompanyConfig = {
      smtp,
      company: {
        name: company?.name ?? "Your Agency",
        email: company?.email ?? null,
        phone: company?.phone ?? null,
      },
      upiId: settings?.bank_upi_id ?? null,
      remindersEnabled: settings?.reminders_enabled ?? false,
      reminderDaysBefore: settings?.reminder_days_before ?? 3,
      reminderOverdueDays: settings?.reminder_overdue_days ?? [1, 7, 14],
    };

    smtpCache.set(companyId, cfg);
    return cfg;
  }

  const stats = {
    proposalsReminded: 0,
    invoicesReminded: 0,
    proposalErrors: 0,
    invoiceErrors: 0,
  };

  const reminderCutoff = new Date(Date.now() - 20 * 3600 * 1000).toISOString();
  const today = new Date().toISOString().slice(0, 10);

  // --- Proposals: sent, expiring within 3 days ---
  const expiryWindow = new Date(Date.now() + 3 * 86400 * 1000)
    .toISOString()
    .slice(0, 10);

  const { data: proposals } = await admin
    .from("proposals")
    .select(
      "id,company_id,proposal_number,project_title,expiry_date,total_paise,last_reminder_at,approval_token,client:clients(client_name,email)"
    )
    .eq("status", "sent")
    .lte("expiry_date", expiryWindow)
    .gte("expiry_date", today)
    .or(`last_reminder_at.is.null,last_reminder_at.lt.${reminderCutoff}`);

  for (const p of proposals ?? []) {
    try {
      const cfg = await getCompanyConfig(p.company_id);
      if (!cfg.smtp || !cfg.remindersEnabled) continue;

      const client = Array.isArray(p.client) ? p.client[0] : p.client;
      const clientEmail = client?.email;
      const clientName = client?.client_name ?? "Client";
      if (!clientEmail) continue;

      const daysUntilExpiry = p.expiry_date ? daysDiff(p.expiry_date) : null;
      const html = buildProposalReminderHtml({
        proposalNumber: p.proposal_number ?? p.id,
        clientName,
        companyName: cfg.company.name,
        companyEmail: cfg.company.email,
        companyPhone: cfg.company.phone,
        projectTitle: p.project_title,
        expiryDate: p.expiry_date ? fmtDate(p.expiry_date) : null,
        totalAmount: fmt(p.total_paise),
        pdfUrl: p.approval_token
          ? `${APP_URL}/api/proposals/${p.id}/pdf?token=${p.approval_token}`
          : `${APP_URL}/api/proposals/${p.id}/pdf`,
        daysUntilExpiry,
      });

      const transporter = createTransporter(cfg.smtp);
      await transporter.sendMail({
        from: formatFrom(cfg.smtp),
        to: clientEmail,
        subject: `Reminder: Proposal ${p.proposal_number ?? p.id} from ${cfg.company.name}`,
        html,
      });

      await admin
        .from("proposals")
        .update({ last_reminder_at: new Date().toISOString() })
        .eq("id", p.id);

      stats.proposalsReminded++;
    } catch {
      stats.proposalErrors++;
    }
  }

  // --- Invoices: due soon OR overdue ---
  // Fetch all unpaid invoices that have a due_date and a client email
  const { data: invoices } = await admin
    .from("invoices")
    .select(
      "id,company_id,invoice_number,due_date,grand_total_paise,outstanding_paise,last_reminder_at,access_token,client_name_snapshot,client:clients(email)"
    )
    .not("status", "in", '("paid","cancelled","void")')
    .not("due_date", "is", null)
    .or(`last_reminder_at.is.null,last_reminder_at.lt.${reminderCutoff}`);

  for (const inv of invoices ?? []) {
    try {
      const cfg = await getCompanyConfig(inv.company_id);
      if (!cfg.smtp || !cfg.remindersEnabled) continue;

      const client = Array.isArray(inv.client) ? inv.client[0] : inv.client;
      const clientEmail = client?.email;
      const clientName = inv.client_name_snapshot ?? "Client";
      if (!clientEmail) continue;

      const diff = daysDiff(inv.due_date);

      // Send if: due in exactly N days before, due today (0), or overdue by one of the configured days
      const shouldSendDueSoon = diff > 0 && diff <= cfg.reminderDaysBefore;
      const shouldSendDueToday = diff === 0;
      const shouldSendOverdue = diff < 0 && cfg.reminderOverdueDays.includes(Math.abs(diff));

      if (!shouldSendDueSoon && !shouldSendDueToday && !shouldSendOverdue) continue;

      const daysOverdue = diff <= 0 ? Math.abs(diff) : 0;
      const html = buildInvoiceReminderHtml({
        invoiceNumber: inv.invoice_number ?? inv.id,
        clientName,
        companyName: cfg.company.name,
        companyEmail: cfg.company.email,
        companyPhone: cfg.company.phone,
        dueDate: fmtDate(inv.due_date),
        grandTotal: fmt(inv.grand_total_paise),
        outstanding: fmt(inv.outstanding_paise),
        daysOverdue,
        dueSoon: diff > 0 ? diff : null,
        pdfUrl: (inv as { access_token?: string | null }).access_token
          ? `${APP_URL}/api/invoices/${inv.id}/pdf?token=${(inv as { access_token?: string | null }).access_token}`
          : `${APP_URL}/api/invoices/${inv.id}/pdf`,
        upiId: cfg.upiId,
      });

      const subject = diff > 0
        ? `Payment Due in ${diff} day${diff === 1 ? "" : "s"}: Invoice ${inv.invoice_number ?? inv.id}`
        : diff === 0
          ? `Payment Due Today: Invoice ${inv.invoice_number ?? inv.id}`
          : `Payment Reminder: Invoice ${inv.invoice_number ?? inv.id} from ${cfg.company.name}`;

      const transporter = createTransporter(cfg.smtp);
      await transporter.sendMail({
        from: formatFrom(cfg.smtp),
        to: clientEmail,
        subject,
        html,
      });

      await admin
        .from("invoices")
        .update({ last_reminder_at: new Date().toISOString() })
        .eq("id", inv.id);

      stats.invoicesReminded++;
    } catch {
      stats.invoiceErrors++;
    }
  }

  return NextResponse.json({ ok: true, ...stats });
}

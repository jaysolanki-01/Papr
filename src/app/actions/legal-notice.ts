"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePermission } from "@/lib/auth/guard";
import type { Invoice, Company, CompanySettings } from "@/types";

interface ActionResult {
  success: boolean;
  error?: string;
}

export async function getLegalSettings() {
  const profile = await requirePermission("legal:manage");
  const supabase = await createClient();

  const { data } = await supabase
    .from("company_settings")
    .select("legal_advocate_name, legal_advocate_bar_no, legal_registered_address, legal_notice_period_days")
    .eq("company_id", profile.company_id)
    .single();

  return data ?? null;
}

export async function updateLegalSettings(formData: FormData): Promise<ActionResult> {
  const profile = await requirePermission("legal:manage");
  const admin = createAdminClient();

  const updates = {
    legal_advocate_name: (formData.get("legal_advocate_name") as string) || null,
    legal_advocate_bar_no: (formData.get("legal_advocate_bar_no") as string) || null,
    legal_registered_address: (formData.get("legal_registered_address") as string) || null,
    legal_notice_period_days: parseInt(formData.get("legal_notice_period_days") as string) || 15,
    updated_at: new Date().toISOString(),
  };

  const { error } = await admin
    .from("company_settings")
    .update(updates)
    .eq("company_id", profile.company_id);

  if (error) return { success: false, error: error.message };

  revalidatePath("/settings/legal");
  return { success: true };
}

export async function markLegalNoticeSent(invoiceId: string): Promise<ActionResult> {
  const profile = await requirePermission("legal:manage");
  const supabase = await createClient();
  const admin = createAdminClient();

  const { data: invoice } = await supabase
    .from("invoices")
    .select("id, company_id")
    .eq("id", invoiceId)
    .eq("company_id", profile.company_id)
    .single();

  if (!invoice) return { success: false, error: "Invoice not found" };

  const { error } = await admin
    .from("invoices")
    .update({ legal_notice_sent_at: new Date().toISOString() })
    .eq("id", invoiceId)
    .eq("company_id", profile.company_id);

  if (error) return { success: false, error: error.message };

  revalidatePath(`/invoices/${invoiceId}`);
  return { success: true };
}

export interface LegalNoticeSendData {
  clientEmail: string | null;
  clientPhone: string | null;
  clientName: string;
  invoiceNumber: string | null;
  outstandingPaise: number;
  dueDate: string | null;
  accessToken: string | null;
  noticePeriodDays: number;
  companyName: string;
}

export async function getLegalNoticeSendData(invoiceId: string): Promise<LegalNoticeSendData> {
  const profile = await requirePermission("legal:manage");
  const admin = createAdminClient();

  const [invoiceRes, settingsRes, companyRes] = await Promise.all([
    admin
      .from("invoices")
      .select("invoice_number, outstanding_paise, due_date, access_token, client_name_snapshot, client_id")
      .eq("id", invoiceId)
      .eq("company_id", profile.company_id)
      .single(),
    admin
      .from("company_settings")
      .select("legal_notice_period_days")
      .eq("company_id", profile.company_id)
      .single(),
    admin
      .from("companies")
      .select("name")
      .eq("id", profile.company_id)
      .single(),
  ]);

  const inv = invoiceRes.data as { invoice_number: string | null; outstanding_paise: number; due_date: string | null; access_token: string | null; client_name_snapshot: string; client_id: string } | null;
  if (!inv) throw new Error("Invoice not found");

  const clientRes = await admin
    .from("clients")
    .select("email, phone")
    .eq("id", inv.client_id)
    .single();

  const client = clientRes.data as { email?: string | null; phone?: string | null } | null;

  return {
    clientEmail: client?.email ?? null,
    clientPhone: client?.phone ?? null,
    clientName: inv.client_name_snapshot,
    invoiceNumber: inv.invoice_number,
    outstandingPaise: inv.outstanding_paise,
    dueDate: inv.due_date,
    accessToken: inv.access_token,
    noticePeriodDays: (settingsRes.data as { legal_notice_period_days?: number | null } | null)?.legal_notice_period_days ?? 15,
    companyName: (companyRes.data as { name: string } | null)?.name ?? "Company",
  };
}

export async function sendLegalNoticeByEmail(invoiceId: string): Promise<ActionResult> {
  const profile = await requirePermission("legal:manage");

  const { getCompanySmtpConfig } = await import("@/app/actions/company");
  const { createTransporter, formatFrom } = await import("@/lib/email/transporter");
  const { renderToBuffer } = await import("@react-pdf/renderer");
  const { createElement } = await import("react");
  const { LegalNoticePdf } = await import("@/lib/pdf/legal-notice-pdf");
  const admin = createAdminClient();

  const smtpConfig = await getCompanySmtpConfig(profile.company_id);
  if (!smtpConfig) {
    return { success: false, error: "Email not configured. Go to Settings → Integrations to set up SMTP." };
  }

  const [invoiceRes, companyRes, settingsRes] = await Promise.all([
    admin.from("invoices").select("*").eq("id", invoiceId).eq("company_id", profile.company_id).single(),
    admin.from("companies").select("*").eq("id", profile.company_id).single(),
    admin.from("company_settings").select("*").eq("company_id", profile.company_id).single(),
  ]);

  if (!invoiceRes.data || !companyRes.data || !settingsRes.data) {
    return { success: false, error: "Invoice not found." };
  }

  const invoice = invoiceRes.data as Invoice;
  const company = companyRes.data as Company;
  const settings = settingsRes.data as CompanySettings;

  const clientRes = await admin.from("clients").select("email").eq("id", invoice.client_id).single();
  const clientEmail = (clientRes.data as { email?: string | null } | null)?.email ?? null;

  if (!clientEmail) {
    return { success: false, error: "Client has no email address on file." };
  }

  const noticeDate = new Date().toISOString().slice(0, 10);
  const noticePeriod = settings.legal_notice_period_days ?? 15;

  const respondByDate = new Date();
  respondByDate.setDate(respondByDate.getDate() + noticePeriod);
  const respondBy = respondByDate.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  const outstanding = `₹${(invoice.outstanding_paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const buffer = await (renderToBuffer as any)(
    createElement(LegalNoticePdf as any, {
      data: {
        company,
        settings,
        invoice,
        noticePeriodDays: noticePeriod,
        noticeDate,
        advocateName: settings.legal_advocate_name,
        advocateBarNo: settings.legal_advocate_bar_no,
        legalAddress: settings.legal_registered_address,
      },
    })
  );

  const html = buildLegalNoticeEmailHtml({
    companyName: company.name,
    clientName: invoice.client_name_snapshot,
    invoiceNumber: invoice.invoice_number ?? "—",
    outstanding,
    noticePeriod,
    respondBy,
  });

  try {
    const transporter = createTransporter(smtpConfig);
    await transporter.sendMail({
      from: formatFrom(smtpConfig),
      to: clientEmail,
      subject: `Legal Notice — ${invoice.invoice_number} — Outstanding Payment of ${outstanding}`,
      html,
      attachments: [
        {
          filename: `Legal-Notice-${invoice.invoice_number ?? invoiceId}.pdf`,
          content: buffer,
          contentType: "application/pdf",
        },
      ],
    });

    // Mark as sent
    const adminClient = createAdminClient();
    await adminClient
      .from("invoices")
      .update({ legal_notice_sent_at: new Date().toISOString() })
      .eq("id", invoiceId)
      .eq("company_id", profile.company_id);

    revalidatePath(`/invoices/${invoiceId}`);
    return { success: true };
  } catch (e: unknown) {
    console.error("Legal notice email failed:", e);
    return { success: false, error: "Failed to send email. Check your SMTP settings." };
  }
}

function buildLegalNoticeEmailHtml(d: {
  companyName: string;
  clientName: string;
  invoiceNumber: string;
  outstanding: string;
  noticePeriod: number;
  respondBy: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Legal Notice</title>
</head>
<body style="margin:0;padding:0;background:#0f0f0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#e5e5e5;">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;margin:40px auto;">
  <tr><td style="background:#1a1a1a;border-radius:12px;overflow:hidden;border:1px solid #2a2a2a;">

    <!-- Red top bar -->
    <tr><td style="background:#C0392B;height:4px;"></td></tr>

    <!-- Header -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:28px 32px;border-bottom:1px solid #2a2a2a;">
          <p style="margin:0;font-size:11px;color:#999;text-transform:uppercase;letter-spacing:1px;">From ${d.companyName}</p>
          <p style="margin:8px 0 0;font-size:22px;font-weight:700;color:#fff;">Legal Notice</p>
          <p style="margin:4px 0 0;font-size:13px;color:#C0392B;font-weight:600;">Outstanding Payment — ${d.invoiceNumber}</p>
        </td>
      </tr>
    </table>

    <!-- Body -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:28px 32px;">
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#ccc;">Dear <strong style="color:#fff;">${d.clientName}</strong>,</p>

          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#ccc;">
            This is a <strong style="color:#fff;">formal legal notice</strong> from <strong style="color:#fff;">${d.companyName}</strong> regarding an outstanding payment of <strong style="color:#ef4444;font-size:18px;">${d.outstanding}</strong> against Invoice No. <strong style="color:#fff;">${d.invoiceNumber}</strong>.
          </p>

          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#ccc;">
            Despite prior reminders, this amount remains unpaid. You are hereby called upon to pay the outstanding amount within <strong style="color:#fff;">${d.noticePeriod} days</strong> of receipt of this notice, on or before <strong style="color:#fff;">${d.respondBy}</strong>.
          </p>

          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#ccc;">
            Failure to pay within the stipulated period will leave us with no option but to initiate appropriate legal proceedings for recovery, including but not limited to civil suits under the Code of Civil Procedure, 1908.
          </p>

          <!-- Notice box -->
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#1f0f0f;border:1px solid #C0392B;border-radius:8px;margin-bottom:20px;">
            <tr>
              <td style="padding:20px 24px;">
                <p style="margin:0 0 4px;font-size:11px;color:#999;text-transform:uppercase;letter-spacing:.5px;">Amount Due</p>
                <p style="margin:0 0 12px;font-size:26px;font-weight:700;color:#ef4444;">${d.outstanding}</p>
                <p style="margin:0;font-size:13px;color:#aaa;">Respond by: <strong style="color:#fff;">${d.respondBy}</strong></p>
              </td>
            </tr>
          </table>

          <p style="margin:0 0 8px;font-size:13px;color:#999;">The complete legal notice is attached as a PDF to this email.</p>
        </td>
      </tr>
    </table>

    <!-- Disclaimer -->
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding:16px 32px 28px;border-top:1px solid #2a2a2a;">
          <p style="margin:0;font-size:11px;color:#555;line-height:1.5;">
            This legal notice was generated using Papr. It is a demand document and does not constitute legal advice. For formal legal proceedings, consult a qualified advocate.
          </p>
        </td>
      </tr>
    </table>

  </td></tr>
</table>
</body>
</html>`;
}

import { renderToBuffer } from "@react-pdf/renderer";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { LegalNoticePdf } from "@/lib/pdf/legal-notice-pdf";
import type { Invoice, Company, CompanySettings, UserRole } from "@/types";

async function buildPdf(invoice: Invoice, company: Company, settings: CompanySettings, noticeDate: string) {
  const noticePeriod = settings.legal_notice_period_days ?? 15;
  return renderToBuffer(
    <LegalNoticePdf
      data={{
        company,
        settings,
        invoice,
        noticePeriodDays: noticePeriod,
        noticeDate,
        advocateName: settings.legal_advocate_name,
        advocateBarNo: settings.legal_advocate_bar_no,
        legalAddress: settings.legal_registered_address,
      }}
    />
  );
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const url = new URL(_request.url);
    const tokenParam = url.searchParams.get("token");
    const noticeDateParam = url.searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
    const isDownload = url.searchParams.get("download") === "1";
    const admin = createAdminClient();

    // Token-based access (for WhatsApp links — unauthenticated)
    if (tokenParam) {
      const { data: invoiceRow } = await admin
        .from("invoices")
        .select("*")
        .eq("id", id)
        .eq("access_token", tokenParam)
        .single();

      if (!invoiceRow) return new Response("Not found", { status: 404 });

      const invoice = invoiceRow as Invoice;
      const [companyRes, settingsRes] = await Promise.all([
        admin.from("companies").select("*").eq("id", invoice.company_id).single(),
        admin.from("company_settings").select("*").eq("company_id", invoice.company_id).single(),
      ]);

      if (!companyRes.data || !settingsRes.data) return new Response("Not found", { status: 404 });

      const buffer = await buildPdf(invoice, companyRes.data as Company, settingsRes.data as CompanySettings, noticeDateParam);
      const filename = `Legal-Notice-${invoice.invoice_number ?? id}.pdf`;

      return new Response(buffer as unknown as BodyInit, {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": isDownload ? `attachment; filename="${filename}"` : `inline; filename="${filename}"`,
        },
      });
    }

    // Authenticated access
    const profile = await getAuthenticatedProfile();
    if (!hasPermission(profile.role as UserRole, "legal:manage")) {
      return new Response("Forbidden", { status: 403 });
    }

    const supabase = await createClient();
    const [invoiceRes, companyRes, settingsRes] = await Promise.all([
      supabase.from("invoices").select("*").eq("id", id).eq("company_id", profile.company_id).single(),
      supabase.from("companies").select("*").eq("id", profile.company_id).single(),
      supabase.from("company_settings").select("*").eq("company_id", profile.company_id).single(),
    ]);

    if (!invoiceRes.data || !companyRes.data || !settingsRes.data) {
      return new Response("Not found", { status: 404 });
    }

    const invoice = invoiceRes.data as Invoice;
    const company = companyRes.data as Company;
    const settings = settingsRes.data as CompanySettings;

    const buffer = await buildPdf(invoice, company, settings, noticeDateParam);
    const filename = `Legal-Notice-${invoice.invoice_number ?? id}.pdf`;

    return new Response(buffer as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": isDownload ? `attachment; filename="${filename}"` : `inline; filename="${filename}"`,
      },
    });
  } catch (err) {
    console.error("legal-notice PDF error:", err);
    return new Response("Failed to generate PDF", { status: 500 });
  }
}

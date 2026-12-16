import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { InvoicePdf } from "@/lib/pdf/invoice-pdf";
import type { Invoice, InvoiceItem, Company, CompanySettings } from "@/types";

async function fetchLogoAsBase64(url: string | null): Promise<string> {
  if (!url) return "";
  try {
    const res = await fetch(url, { cache: "force-cache" });
    if (!res.ok) return "";
    const buf = await res.arrayBuffer();
    const mime = res.headers.get("content-type") ?? "image/png";
    return `data:${mime};base64,${Buffer.from(buf).toString("base64")}`;
  } catch { return ""; }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const profile = await getAuthenticatedProfile();
    const supabase = await createClient();

    const [invoiceRes, itemsRes, companyRes, settingsRes] = await Promise.all([
      supabase
        .from("invoices")
        .select("*")
        .eq("id", id)
        .eq("company_id", profile.company_id)
        .single(),
      supabase
        .from("invoice_items")
        .select("*")
        .eq("invoice_id", id)
        .order("sort_order"),
      supabase
        .from("companies")
        .select("*")
        .eq("id", profile.company_id)
        .single(),
      supabase
        .from("company_settings")
        .select("*")
        .eq("company_id", profile.company_id)
        .single(),
    ]);

    if (!invoiceRes.data || !companyRes.data || !settingsRes.data) {
      return new Response("Not found", { status: 404 });
    }

    const invoice = invoiceRes.data as Invoice;

    const company = companyRes.data as Company;
    const [clientRes, logoSrc, signatureSrc] = await Promise.all([
      supabase
        .from("clients")
        .select("phone, email")
        .eq("id", invoice.client_id)
        .eq("company_id", profile.company_id)
        .single(),
      fetchLogoAsBase64(company.logo_url),
      fetchLogoAsBase64(company.signature_url),
    ]);

    const buffer = await renderToBuffer(
      <InvoicePdf
        invoice={invoice}
        items={(itemsRes.data ?? []) as InvoiceItem[]}
        company={company}
        settings={settingsRes.data as CompanySettings}
        logoSrc={logoSrc}
        signatureSrc={signatureSrc || undefined}
        clientPhone={clientRes.data?.phone ?? null}
        clientEmail={clientRes.data?.email ?? null}
      />
    );

    const filename = invoice.invoice_number
      ? `${invoice.invoice_number.replace(/\//g, "-")}.pdf`
      : `Invoice-Draft-${id.slice(0, 8)}.pdf`;

    const url = new URL(_request.url);
    const disposition = url.searchParams.get("download") === "1"
      ? `attachment; filename="${filename}"`
      : `inline; filename="${filename}"`;

    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": disposition,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Failed to generate PDF", { status: 500 });
  }
}

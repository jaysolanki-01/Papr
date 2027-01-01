import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { ProposalPdf } from "@/lib/pdf/proposal-pdf";
import type { Proposal, ProposalItem, Company, CompanySettings } from "@/types";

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
    const url = new URL(_request.url);
    const tokenParam = url.searchParams.get("token");

    const admin = createAdminClient();

    // Token-based access (unauthenticated clients from emails / approve page)
    if (tokenParam) {
      const { data: proposal } = await admin
        .from("proposals")
        .select("*")
        .eq("id", id)
        .eq("approval_token", tokenParam)
        .single();
      if (!proposal) return new Response("Not found", { status: 404 });

      const [itemsRes, companyRes, settingsRes, clientRes] = await Promise.all([
        admin.from("proposal_items").select("*").eq("proposal_id", id).order("sort_order"),
        admin.from("companies").select("*").eq("id", proposal.company_id).single(),
        admin.from("company_settings").select("*").eq("company_id", proposal.company_id).single(),
        admin.from("clients").select("client_name, company_name, email, phone, gstin, billing_address, city, state, pincode").eq("id", proposal.client_id).single(),
      ]);

      if (!companyRes.data || !settingsRes.data) return new Response("Not found", { status: 404 });

      if (proposal.source_pdf_path) {
        const { data: signed } = await admin.storage
          .from("proposal-pdfs")
          .createSignedUrl(proposal.source_pdf_path, 300);
        if (signed?.signedUrl) return Response.redirect(signed.signedUrl, 302);
      }

      const company = companyRes.data as Company;
      const [logoSrc, signatureSrc, qrSrc] = await Promise.all([
        fetchLogoAsBase64(company.logo_url),
        fetchLogoAsBase64(company.signature_url),
        fetchLogoAsBase64(company.payment_qr_url),
      ]);
      const c = clientRes.data;
      const clientName = c?.company_name || c?.client_name || "Unknown Client";
      const clientAddress = c ? [c.billing_address, c.city, c.state, c.pincode].filter(Boolean).join(", ") : null;

      const buffer = await renderToBuffer(
        <ProposalPdf
          proposal={{ ...proposal, client_name: clientName, client_email: c?.email ?? null, client_phone: c?.phone ?? null, client_gstin: c?.gstin ?? null, client_address: clientAddress }}
          items={(itemsRes.data ?? []) as ProposalItem[]}
          company={company}
          settings={settingsRes.data as CompanySettings}
          logoSrc={logoSrc}
          signatureSrc={signatureSrc || undefined}
          qrSrc={qrSrc || undefined}
        />
      );
      const companySlug = company.name.replace(/\s+/g, "-").replace(/[^a-zA-Z0-9-]/g, "");
      const filename = proposal.proposal_number
        ? `${companySlug}-${proposal.proposal_number.replace(/\//g, "-")}.pdf`
        : `${companySlug}-Proposal.pdf`;
      const disposition = url.searchParams.get("download") === "1"
        ? `attachment; filename="${filename}"`
        : `inline; filename="${filename}"`;
      return new Response(new Uint8Array(buffer), {
        headers: { "Content-Type": "application/pdf", "Content-Disposition": disposition, "Cache-Control": "private, no-store" },
      });
    }

    // Session-based access (authenticated internal users)
    const profile = await getAuthenticatedProfile();
    const supabase = await createClient();

    const [proposalRes, itemsRes, companyRes, settingsRes] = await Promise.all([
      supabase
        .from("proposals")
        .select("*, client:clients(client_name, company_name, email, phone, gstin, billing_address, city, state, pincode)")
        .eq("id", id)
        .eq("company_id", profile.company_id)
        .single(),
      supabase
        .from("proposal_items")
        .select("*")
        .eq("proposal_id", id)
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

    if (!proposalRes.data || !companyRes.data || !settingsRes.data) {
      return new Response("Not found", { status: 404 });
    }

    // If the proposal was imported from a PDF, serve the original file
    if (proposalRes.data.source_pdf_path) {
      const { data: signed } = await admin.storage
        .from("proposal-pdfs")
        .createSignedUrl(proposalRes.data.source_pdf_path, 300); // 5-min URL
      if (signed?.signedUrl) {
        return Response.redirect(signed.signedUrl, 302);
      }
    }

    const company = companyRes.data as Company;
    const [logoSrc, signatureSrc, qrSrc] = await Promise.all([
      fetchLogoAsBase64(company.logo_url),
      fetchLogoAsBase64(company.signature_url),
      fetchLogoAsBase64(company.payment_qr_url),
    ]);

    type ClientJoin = {
      client_name: string;
      company_name: string | null;
      email: string | null;
      phone: string | null;
      gstin: string | null;
      billing_address: string | null;
      city: string | null;
      state: string | null;
      pincode: string | null;
    };

    const proposal = proposalRes.data as Proposal & { client: ClientJoin | null };
    const client = proposal.client;
    // Prefer business/company name; fall back to contact name
    const clientName = client?.company_name || client?.client_name || "Unknown Client";
    const clientAddress = client
      ? [client.billing_address, client.city, client.state, client.pincode].filter(Boolean).join(", ")
      : null;

    const buffer = await renderToBuffer(
      <ProposalPdf
        proposal={{
          ...proposal,
          client_name: clientName,
          client_email: client?.email ?? null,
          client_phone: client?.phone ?? null,
          client_gstin: client?.gstin ?? null,
          client_address: clientAddress,
        }}
        items={(itemsRes.data ?? []) as ProposalItem[]}
        company={company}
        settings={settingsRes.data as CompanySettings}
        logoSrc={logoSrc}
        signatureSrc={signatureSrc || undefined}
        qrSrc={qrSrc || undefined}
      />
    );

    const companySlug = company.name.replace(/\s+/g, "-").replace(/[^a-zA-Z0-9-]/g, "");
    const filename = proposal.proposal_number
      ? `${companySlug}-${proposal.proposal_number.replace(/\//g, "-")}.pdf`
      : `${companySlug}-Proposal-${proposal.project_title.replace(/\s+/g, "-")}.pdf`;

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
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const name = err instanceof Error ? err.constructor.name : typeof err;
    console.error("[PDF route error]", { name, msg, stack: err instanceof Error ? err.stack : undefined });
    return new Response(`Failed to generate PDF\n[${name}] ${msg}`, { status: 500 });
  }
}

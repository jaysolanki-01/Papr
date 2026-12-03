import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { ProposalPdf } from "@/lib/pdf/proposal-pdf";
import type { Proposal, ProposalItem, Company, CompanySettings } from "@/types";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const profile = await getAuthenticatedProfile();
    const supabase = await createClient();

    const [proposalRes, itemsRes, companyRes, settingsRes] = await Promise.all([
      supabase
        .from("proposals")
        .select("*, client:clients(client_name)")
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

    const proposal = proposalRes.data as Proposal & { client: { client_name: string }[] };
    const clientName = proposal.client?.[0]?.client_name ?? "Unknown Client";

    const buffer = await renderToBuffer(
      <ProposalPdf
        proposal={{ ...proposal, client_name: clientName }}
        items={(itemsRes.data ?? []) as ProposalItem[]}
        company={companyRes.data as Company}
        settings={settingsRes.data as CompanySettings}
      />
    );

    const filename = proposal.proposal_number
      ? `${proposal.proposal_number.replace(/\//g, "-")}.pdf`
      : `Proposal-${proposal.project_title.replace(/\s+/g, "-")}.pdf`;

    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch {
    return new Response("Failed to generate PDF", { status: 500 });
  }
}

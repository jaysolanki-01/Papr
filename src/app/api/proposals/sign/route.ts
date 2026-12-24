import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  try {
    const { token, signature_data_url, signer_name } = await request.json();

    if (!token || !signature_data_url || !signer_name?.trim()) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    if (!signature_data_url.startsWith("data:image/png;base64,")) {
      return NextResponse.json({ error: "Invalid signature format" }, { status: 400 });
    }

    const supabase = createAdminClient();

    const { data: proposal, error: fetchError } = await supabase
      .from("proposals")
      .select("id, status, company_id")
      .eq("approval_token", token)
      .single();

    if (fetchError || !proposal) {
      return NextResponse.json({ error: "Proposal not found" }, { status: 404 });
    }

    if (!["sent", "pending_approval", "approved", "changes_requested", "draft"].includes(proposal.status)) {
      return NextResponse.json({ error: "Proposal cannot be signed in its current state" }, { status: 409 });
    }

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
      request.headers.get("x-real-ip") ??
      "unknown";

    const { error: updateError } = await supabase
      .from("proposals")
      .update({
        status: "accepted",
        approved_at: new Date().toISOString(),
        client_signature: signature_data_url,
        signer_name: signer_name.trim(),
        signed_at: new Date().toISOString(),
        signer_ip: ip,
      })
      .eq("approval_token", token);

    if (updateError) {
      return NextResponse.json({ error: "Failed to save signature" }, { status: 500 });
    }

    await supabase.from("proposal_approvals").insert({
      proposal_id: proposal.id,
      action: "accepted",
      performed_by: null,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

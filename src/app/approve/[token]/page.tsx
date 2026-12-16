export const instant = false;

import { createAdminClient } from "@/lib/supabase/admin";
import { formatCurrency } from "@/lib/calculations/money";
import { formatDate } from "@/lib/utils/dates";
import { revalidatePath } from "next/cache";
import { CheckCircle, XCircle, Clock, AlertCircle } from "lucide-react";
import { redirect } from "next/navigation";

// ─── Token-based server actions ───────────────────────────────────────────────

async function handleAccept(token: string) {
  "use server";
  const supabase = createAdminClient();
  const { data: proposal } = await supabase
    .from("proposals")
    .select("id, status, company_id")
    .eq("approval_token", token)
    .single();

  if (!proposal) return;
  if (!["sent", "pending_approval", "approved", "changes_requested", "draft"].includes(proposal.status)) return;

  await supabase
    .from("proposals")
    .update({ status: "accepted", approved_at: new Date().toISOString() })
    .eq("approval_token", token);

  await supabase.from("proposal_approvals").insert({
    proposal_id: proposal.id,
    action: "accepted",
    performed_by: null,
  });

  revalidatePath(`/proposals/${proposal.id}`);
  redirect(`/approve/${token}?done=accepted`);
}

async function handleRequestChanges(fd: FormData) {
  "use server";
  const token = fd.get("token") as string;
  const note = fd.get("note") as string;
  const supabase = createAdminClient();

  const { data: proposal } = await supabase
    .from("proposals")
    .select("id, status")
    .eq("approval_token", token)
    .single();

  if (!proposal) return;

  await supabase
    .from("proposals")
    .update({ status: "changes_requested", requested_changes: note || null })
    .eq("approval_token", token);

  revalidatePath(`/proposals/${proposal.id}`);
  redirect(`/approve/${token}?done=changes`);
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function ApprovePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ show?: string; done?: string }>;
}) {
  const { token } = await params;
  const { show, done } = await searchParams;

  const supabase = createAdminClient();

  const { data: proposal } = await supabase
    .from("proposals")
    .select(`
      id, proposal_number, project_title, project_description,
      proposal_date, expiry_date, total_paise, status, approval_token,
      company:companies(name, email, phone),
      client:clients(client_name, company_name)
    `)
    .eq("approval_token", token)
    .single();

  if (!proposal) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-xl border p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-12 w-12 text-red-400 mb-4" />
          <h1 className="text-xl font-semibold text-gray-900 mb-2">Proposal Not Found</h1>
          <p className="text-gray-500 text-sm">This link may be invalid or has expired.</p>
        </div>
      </div>
    );
  }

  const rawCompany = Array.isArray(proposal.company) ? proposal.company[0] : proposal.company;
  const rawClient = Array.isArray(proposal.client) ? proposal.client[0] : proposal.client;
  const companyName = rawCompany?.name ?? "Unknown Company";
  const clientName = rawClient?.company_name || rawClient?.client_name || "Client";
  const ref = proposal.proposal_number ? `Proposal ${proposal.proposal_number}` : "Proposal";
  const isExpired = proposal.expiry_date ? new Date(proposal.expiry_date) < new Date() : false;
  const isClosed = ["accepted", "rejected", "cancelled", "expired"].includes(proposal.status);
  const isOpen = !isClosed && !isExpired;

  const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
    accepted: { label: "Accepted", color: "text-emerald-600 bg-emerald-50 border-emerald-200", icon: <CheckCircle className="h-4 w-4" /> },
    rejected: { label: "Rejected", color: "text-red-600 bg-red-50 border-red-200", icon: <XCircle className="h-4 w-4" /> },
    changes_requested: { label: "Changes Requested", color: "text-orange-600 bg-orange-50 border-orange-200", icon: <Clock className="h-4 w-4" /> },
    sent: { label: "Awaiting Response", color: "text-blue-600 bg-blue-50 border-blue-200", icon: <Clock className="h-4 w-4" /> },
    approved: { label: "Awaiting Response", color: "text-blue-600 bg-blue-50 border-blue-200", icon: <Clock className="h-4 w-4" /> },
    pending_approval: { label: "Awaiting Response", color: "text-blue-600 bg-blue-50 border-blue-200", icon: <Clock className="h-4 w-4" /> },
    draft: { label: "Awaiting Response", color: "text-blue-600 bg-blue-50 border-blue-200", icon: <Clock className="h-4 w-4" /> },
  };

  const sc = statusConfig[proposal.status] ?? { label: proposal.status, color: "text-gray-600 bg-gray-50 border-gray-200", icon: <Clock className="h-4 w-4" /> };
  const pdfUrl = `/api/proposals/${proposal.id}/pdf?token=${token}`;

  const acceptAction = handleAccept.bind(null, token);

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-5">

        {/* Header */}
        <div className="bg-white rounded-xl border shadow-sm p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">{companyName}</p>
              <h1 className="text-2xl font-bold text-gray-900">{ref}</h1>
              <p className="text-gray-500 mt-1">{proposal.project_title}</p>
            </div>
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${sc.color}`}>
              {sc.icon}{sc.label}
            </span>
          </div>
        </div>

        {/* Details */}
        <div className="bg-white rounded-xl border shadow-sm p-6">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">Proposal Details</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-gray-400 mb-0.5">Prepared For</p>
              <p className="text-sm font-medium text-gray-900">{clientName}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-0.5">Date</p>
              <p className="text-sm font-medium text-gray-900">{formatDate(proposal.proposal_date)}</p>
            </div>
            {proposal.expiry_date && (
              <div>
                <p className="text-xs text-gray-400 mb-0.5">Valid Until</p>
                <p className={`text-sm font-medium ${isExpired ? "text-red-600" : "text-gray-900"}`}>
                  {formatDate(proposal.expiry_date)}{isExpired ? " (Expired)" : ""}
                </p>
              </div>
            )}
            <div>
              <p className="text-xs text-gray-400 mb-0.5">Total</p>
              <p className="text-sm font-bold text-gray-900">{formatCurrency(proposal.total_paise)}</p>
            </div>
          </div>
          {proposal.project_description && (
            <div className="mt-4 pt-4 border-t">
              <p className="text-xs text-gray-400 mb-1">Description</p>
              <p className="text-sm text-gray-600 leading-relaxed">{proposal.project_description}</p>
            </div>
          )}
          <div className="mt-4 pt-4 border-t">
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              View / Download PDF →
            </a>
          </div>
        </div>

        {/* Success: Accepted */}
        {done === "accepted" || proposal.status === "accepted" ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-8 text-center">
            <CheckCircle className="mx-auto h-12 w-12 text-emerald-500 mb-3" />
            <h2 className="text-lg font-semibold text-emerald-800 mb-1">Proposal Accepted!</h2>
            <p className="text-sm text-emerald-700">
              Thank you, {clientName}. {companyName} has been notified and will be in touch shortly.
            </p>
          </div>
        ) : done === "changes" || proposal.status === "changes_requested" ? (
          <div className="bg-orange-50 border border-orange-200 rounded-xl p-8 text-center">
            <Clock className="mx-auto h-12 w-12 text-orange-500 mb-3" />
            <h2 className="text-lg font-semibold text-orange-800 mb-1">Changes Requested</h2>
            <p className="text-sm text-orange-700">
              Your feedback has been sent to {companyName}. They&apos;ll review and get back to you.
            </p>
          </div>
        ) : isExpired ? (
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-8 text-center">
            <AlertCircle className="mx-auto h-10 w-10 text-gray-400 mb-3" />
            <h2 className="text-lg font-semibold text-gray-700 mb-1">Proposal Expired</h2>
            <p className="text-sm text-gray-500">
              This proposal expired on {formatDate(proposal.expiry_date!)}. Please contact {companyName} for a revised proposal.
            </p>
          </div>
        ) : isClosed ? null : show === "changes" ? (
          /* Request Changes form */
          <div className="bg-white rounded-xl border shadow-sm p-6">
            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">Request Changes</h2>
            <form action={handleRequestChanges}>
              <input type="hidden" name="token" value={token} />
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Describe the changes you&apos;d like
              </label>
              <textarea
                name="note"
                rows={4}
                required
                placeholder="Please revise the timeline / pricing / scope..."
                className="w-full border rounded-lg px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"
              />
              <div className="flex gap-3 mt-4">
                <button
                  type="submit"
                  className="flex-1 bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold py-2.5 px-4 rounded-lg transition-colors"
                >
                  Submit Feedback
                </button>
                <a
                  href={`/approve/${token}`}
                  className="px-4 py-2.5 text-sm text-gray-600 hover:text-gray-900 border rounded-lg transition-colors"
                >
                  Back
                </a>
              </div>
            </form>
          </div>
        ) : isOpen ? (
          /* Main action buttons */
          <div className="bg-white rounded-xl border shadow-sm p-6">
            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">Your Response</h2>
            <div className="flex flex-col sm:flex-row gap-3">
              <form action={acceptAction} className="flex-1">
                <button
                  type="submit"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold py-3 px-4 rounded-lg transition-colors"
                >
                  ✓ Accept Proposal
                </button>
              </form>
              <a
                href={`/approve/${token}?show=changes`}
                className="flex-1 bg-white hover:bg-gray-50 text-gray-700 text-sm font-medium py-3 px-4 rounded-lg text-center border transition-colors"
              >
                Request Changes
              </a>
            </div>
          </div>
        ) : null}

        <p className="text-center text-xs text-gray-400 pb-4">
          Proposal prepared by {companyName}
          {rawCompany?.email ? ` · ${rawCompany.email}` : ""}
          {rawCompany?.phone ? ` · ${rawCompany.phone}` : ""}
        </p>
      </div>
    </div>
  );
}

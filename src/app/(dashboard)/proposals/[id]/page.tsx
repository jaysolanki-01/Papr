import Link from "next/link";
import { ArrowLeft, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import { getProposal, getProposalItems } from "@/app/actions/proposals";
import { createClient } from "@/lib/supabase/server";
import { ProposalActions } from "@/components/proposals/proposal-actions";
import { ProposalHeaderActions } from "@/components/proposals/proposal-header-actions";
import { ProposalPdfPreview } from "@/components/proposals/proposal-pdf-preview";
import { formatCurrency } from "@/lib/calculations/money";
import { formatDate } from "@/lib/utils/dates";
import type { UserRole, ProposalStatus } from "@/types";
const statusColors: Record<
  string,
  "default" | "secondary" | "outline" | "destructive"
> = {
  draft: "secondary",
  pending_approval: "outline",
  approved: "default",
  sent: "default",
  accepted: "default",
  rejected: "destructive",
  cancelled: "destructive",
  expired: "secondary",
  changes_requested: "outline",
};

export default async function ProposalDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;
  const supabase = await createClient();

  const [proposal, items, existingInvoice, companyRes] = await Promise.all([
    getProposal(id),
    getProposalItems(id),
    supabase
      .from("invoices")
      .select("id")
      .eq("proposal_id", id)
      .eq("company_id", profile.company_id)
      .maybeSingle(),
    supabase
      .from("companies")
      .select("name")
      .eq("id", profile.company_id)
      .single(),
  ]);

  const canEdit =
    hasPermission(role, "proposals:edit_draft") &&
    !["cancelled", "rejected"].includes(proposal.status);

  const resolveOne = <T,>(v: T[] | T | null | undefined): T | null =>
    !v ? null : Array.isArray(v) ? (v[0] ?? null) : v;
  const resolvedClient = resolveOne(proposal.client) as {
    client_name: string;
    company_name: string | null;
    email: string | null;
    phone: string | null;
  } | null;
  const clientName = resolvedClient?.company_name || resolvedClient?.client_name || "Unknown Client";
  const clientEmail = resolvedClient?.email ?? null;
  const clientPhone = resolvedClient?.phone ?? null;
  const companyName = companyRes.data?.name ?? "";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {proposal.is_deleted && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <Trash2 className="h-4 w-4 shrink-0" />
          <span>This proposal is in the trash. Restore it from the </span>
          <Link href="/trash" className="font-medium underline underline-offset-2">trash page</Link>
          <span> to make it active again.</span>
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href={proposal.is_deleted ? "/trash" : "/proposals"}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="whitespace-nowrap text-xl font-semibold tracking-tight sm:text-2xl">
                {proposal.project_title}
              </h1>
              <Badge
                variant={statusColors[proposal.status] ?? "secondary"}
              >
                {proposal.status.replace(/_/g, " ")}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {clientName}
              {proposal.proposal_number &&
                ` · ${proposal.proposal_number}`}
            </p>
          </div>
        </div>
        {!proposal.is_deleted && <ProposalHeaderActions
          proposalId={id}
          canEdit={canEdit}
          proposalStatus={proposal.status}
          clientEmail={clientEmail}
          clientPhone={clientPhone}
          projectTitle={proposal.project_title}
          proposalNumber={proposal.proposal_number}
          companyName={companyName}
          approvalToken={proposal.approval_token}
        />}
      </div>

      {!proposal.is_deleted && <ProposalActions
        proposalId={id}
        status={proposal.status as ProposalStatus}
        role={role}
        canSubmit={hasPermission(role, "proposals:submit")}
        canMarkSent={hasPermission(role, "proposals:mark_sent")}
        canConvert={hasPermission(role, "invoices:create")}
        hasInvoice={!!existingInvoice.data}
      />}

      {proposal.status === "changes_requested" &&
        proposal.requested_changes && (
          <Card className="border-orange-500/50 bg-orange-50 dark:bg-orange-950/20">
            <CardHeader>
              <CardTitle className="text-sm text-orange-700 dark:text-orange-400">
                Changes Requested
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm">
                {proposal.requested_changes}
              </p>
            </CardContent>
          </Card>
        )}

      {proposal.status === "rejected" && proposal.rejection_reason && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardHeader>
            <CardTitle className="text-sm text-destructive">
              Rejection Reason
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm">
              {proposal.rejection_reason}
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Proposal Date</p>
            <p className="mt-1 text-sm font-medium">
              {formatDate(proposal.proposal_date)}
            </p>
          </CardContent>
        </Card>
        {proposal.expiry_date && (
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Valid Until</p>
              <p className="mt-1 text-sm font-medium">
                {formatDate(proposal.expiry_date)}
              </p>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="mt-1 text-lg font-semibold">
              {formatCurrency(proposal.total_paise)}
            </p>
          </CardContent>
        </Card>
      </div>

      {proposal.project_description && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Project Description</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm">
              {proposal.project_description}
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Line Items</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Service</TableHead>
                <TableHead className="hidden sm:table-cell text-right">Qty</TableHead>
                <TableHead className="hidden sm:table-cell text-right">Rate</TableHead>
                <TableHead className="hidden sm:table-cell text-right">
                  Tax
                </TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow
                  key={item.id}
                  className={item.is_optional ? "opacity-60" : ""}
                >
                  <TableCell>
                    <div>
                      <p className="text-sm font-medium">
                        {item.service_name}
                        {item.is_optional && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            (optional)
                          </span>
                        )}
                      </p>
                      {item.description && (
                        <p className="text-xs text-muted-foreground">
                          {item.description}
                        </p>
                      )}
                      <p className="sm:hidden text-xs text-muted-foreground">
                        {item.quantity} {item.unit} × {formatCurrency(item.rate_paise)}
                        {item.tax_percent ? ` + ${item.tax_percent}% tax` : ""}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-right text-sm">
                    {item.quantity} {item.unit}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-right text-sm">
                    {formatCurrency(item.rate_paise)}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-right text-sm">
                    {item.tax_percent}%
                  </TableCell>
                  <TableCell className="text-right text-sm font-medium whitespace-nowrap">
                    {formatCurrency(item.total_paise)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>

          <Separator className="my-3" />

          <div className="space-y-1 text-right text-sm">
            <p className="text-muted-foreground">
              Subtotal: {formatCurrency(proposal.subtotal_paise)}
            </p>
            {proposal.discount_amount_paise > 0 && (
              <p className="text-muted-foreground">
                Discount ({proposal.discount_type === "percentage"
                  ? `${proposal.discount_value}%`
                  : "fixed"}
                ): -{formatCurrency(proposal.discount_amount_paise)}
              </p>
            )}
            <p className="text-muted-foreground">
              Tax: {formatCurrency(proposal.tax_amount_paise)}
            </p>
            <p className="text-lg font-semibold">
              Total: {formatCurrency(proposal.total_paise)}
            </p>
          </div>
        </CardContent>
      </Card>

      {(proposal.scope_of_work ||
        proposal.deliverables ||
        proposal.timeline ||
        proposal.payment_terms ||
        proposal.terms_and_conditions) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Terms & Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {proposal.scope_of_work && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Scope of Work
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm">
                  {proposal.scope_of_work}
                </p>
              </div>
            )}
            {proposal.deliverables && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Deliverables
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm">
                  {proposal.deliverables}
                </p>
              </div>
            )}
            {proposal.timeline && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Timeline
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm">
                  {proposal.timeline}
                </p>
              </div>
            )}
            {proposal.payment_terms && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Payment Terms
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm">
                  {proposal.payment_terms}
                </p>
              </div>
            )}
            {proposal.terms_and_conditions && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Terms & Conditions
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm">
                  {proposal.terms_and_conditions}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {proposal.additional_notes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm">
              {proposal.additional_notes}
            </p>
          </CardContent>
        </Card>
      )}

      <ProposalPdfPreview proposalId={id} />

      <div className="text-xs text-muted-foreground">
        Created {formatDate(proposal.created_at)}
        {proposal.approved_at &&
          ` · Approved ${formatDate(proposal.approved_at)}`}
        {proposal.sent_at && ` · Sent ${formatDate(proposal.sent_at)}`}
      </div>
    </div>
  );
}

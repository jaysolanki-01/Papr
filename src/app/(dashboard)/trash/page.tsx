import Link from "next/link";
import { Trash2, FileText, Receipt, Users, Eye } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getTrashItems } from "@/app/actions/trash";
import { TrashItemActions } from "@/components/trash/trash-actions";
import { formatCurrency } from "@/lib/calculations/money";
import { formatDate } from "@/lib/utils/dates";

function resolveOne<T>(val: T[] | T | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

const statusColors: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  draft: "secondary",
  pending_approval: "outline",
  approved: "default",
  accepted: "default",
  sent: "default",
  rejected: "destructive",
  cancelled: "destructive",
  expired: "secondary",
  changes_requested: "outline",
  issued: "default",
  paid: "default",
  partially_paid: "outline",
  overdue: "destructive",
};

export default async function TrashPage() {
  const { invoices, proposals, clients } = await getTrashItems();
  const totalItems = invoices.length + proposals.length + clients.length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
          <Trash2 className="h-6 w-6 text-muted-foreground" />
          Trash
        </h1>
        <p className="text-sm text-muted-foreground">
          {totalItems === 0
            ? "Trash is empty."
            : `${totalItems} item${totalItems !== 1 ? "s" : ""} in trash. Restore or permanently delete.`}
        </p>
      </div>

      {totalItems === 0 ? (
        <Card>
          <CardContent className="flex h-48 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            <Trash2 className="h-8 w-8 opacity-30" />
            <p>Trash is empty</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {invoices.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-muted-foreground" />
                  Invoices ({invoices.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {invoices.map((invoice) => {
                  const clientName =
                    resolveOne(invoice.client)?.client_name ??
                    invoice.client_name_snapshot;
                  const label = invoice.invoice_number ?? "Draft Invoice";
                  return (
                    <div
                      key={invoice.id}
                      className="flex items-center justify-between rounded-md border border-border p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium">{label}</p>
                          <Badge
                            variant={statusColors[invoice.status] ?? "secondary"}
                            className="shrink-0"
                          >
                            {invoice.status.replace(/_/g, " ")}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {clientName}
                          {" · "}
                          {formatCurrency(invoice.grand_total_paise)}
                          {" · "}
                          Deleted {formatDate(invoice.deleted_at)}
                        </p>
                      </div>
                      <div className="ml-4 shrink-0">
                        <TrashItemActions id={invoice.id} type="invoice" label={label} />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {proposals.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  Proposals ({proposals.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {proposals.map((proposal) => {
                  const clientName = resolveOne(proposal.client)?.client_name ?? "Unknown Client";
                  const label = proposal.project_title;
                  return (
                    <div
                      key={proposal.id}
                      className="flex items-center justify-between rounded-md border border-border p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium">{label}</p>
                          {proposal.proposal_number && (
                            <span className="text-xs text-muted-foreground">
                              {proposal.proposal_number}
                            </span>
                          )}
                          <Badge
                            variant={statusColors[proposal.status] ?? "secondary"}
                            className="shrink-0"
                          >
                            {proposal.status.replace(/_/g, " ")}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {clientName}
                          {" · "}
                          {formatCurrency(proposal.total_paise)}
                          {" · "}
                          Deleted {formatDate(proposal.deleted_at)}
                        </p>
                      </div>
                      <div className="ml-4 shrink-0">
                        <TrashItemActions id={proposal.id} type="proposal" label={label} />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
          {clients.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  Clients ({clients.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {clients.map((client) => (
                  <div
                    key={client.id}
                    className="flex items-center justify-between rounded-md border border-border p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{client.client_name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {client.company_name ?? client.email ?? "No details"}
                        {" · "}
                        Deleted {formatDate(client.deleted_at)}
                      </p>
                    </div>
                    <div className="ml-4 flex items-center gap-2 shrink-0">
                      <Link
                        href={`/clients/${client.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors"
                      >
                        <Eye className="h-3 w-3" />
                        View
                      </Link>
                      <TrashItemActions id={client.id} type="client" label={client.client_name} />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

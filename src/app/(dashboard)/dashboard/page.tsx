import Link from "next/link";
import {
  Users,
  FileText,
  Receipt,
  CreditCard,
  TrendingUp,
  Clock,
  AlertCircle,
  CheckCircle2,
  Plus,
  ArrowRight,
  CalendarX,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getDashboardStats,
  getRecentProposals,
  getRecentInvoices,
} from "@/app/actions/dashboard";
import { markOverdueInvoices, getOverdueInvoices } from "@/app/actions/invoices";
import type { InvoiceWithClient } from "@/app/actions/invoices";
import { formatCurrency } from "@/lib/calculations/money";
import { formatDate } from "@/lib/utils/dates";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import type { UserRole } from "@/types";

function resolveOne<T>(val: T[] | T | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

function daysOverdue(dueDate: string): number {
  const due = new Date(dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
}

function OverdueAlertBanner({ invoices }: { invoices: InvoiceWithClient[] }) {
  if (invoices.length === 0) return null;
  return (
    <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-destructive">
          <CalendarX className="h-4 w-4 shrink-0" />
          <span className="text-sm font-semibold">
            {invoices.length} overdue invoice{invoices.length !== 1 ? "s" : ""} require attention
          </span>
        </div>
        <Link
          href="/invoices"
          className="text-xs text-destructive/80 hover:text-destructive"
        >
          View all <ArrowRight className="inline h-3 w-3" />
        </Link>
      </div>
      <div className="space-y-2">
        {invoices.slice(0, 5).map((invoice) => {
          const days = invoice.due_date ? daysOverdue(invoice.due_date) : 0;
          const clientName = resolveOne(invoice.client)?.client_name ?? "Unknown client";
          return (
            <Link
              key={invoice.id}
              href={`/invoices/${invoice.id}`}
              className="flex items-center justify-between rounded-md border border-destructive/20 bg-background px-3 py-2 text-sm transition-colors hover:bg-destructive/5"
            >
              <div className="min-w-0 flex-1">
                <span className="font-medium">{invoice.invoice_number ?? "Draft"}</span>
                <span className="mx-2 text-muted-foreground">&middot;</span>
                <span className="text-muted-foreground">{clientName}</span>
              </div>
              <div className="ml-3 flex items-center gap-3 text-xs shrink-0">
                <span className="font-medium">{formatCurrency(invoice.grand_total_paise)}</span>
                <span className="rounded-full bg-destructive/15 px-2 py-0.5 font-medium text-destructive">
                  {days}d overdue
                </span>
              </div>
            </Link>
          );
        })}
        {invoices.length > 5 && (
          <p className="text-center text-xs text-muted-foreground">
            and {invoices.length - 5} more&hellip;
          </p>
        )}
      </div>
    </div>
  );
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

function StatCard({
  title,
  value,
  icon: Icon,
  description,
}: {
  title: string;
  value: string;
  icon: React.ElementType;
  description?: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="min-w-0 break-words text-base font-bold tabular-nums leading-tight sm:text-xl lg:text-2xl">{value}</div>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage() {

  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;
  const canViewFinancial = hasPermission(role, "dashboard:view_financial");
  const canViewInvoices = hasPermission(role, "invoices:view");

  const [stats, recentProposals, recentInvoices, overdueInvoices] = await Promise.all([
    getDashboardStats(),
    getRecentProposals(),
    getRecentInvoices(),
    canViewInvoices ? getOverdueInvoices() : Promise.resolve([]),
    canViewInvoices ? markOverdueInvoices() : Promise.resolve(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Welcome back, {profile.full_name}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasPermission(role, "clients:create") && (
            <Button variant="outline" size="sm" render={<Link href="/clients/new" />}>
              <Plus className="mr-1 h-4 w-4" />
              Client
            </Button>
          )}
          {hasPermission(role, "proposals:create") && (
            <Button size="sm" render={<Link href="/proposals/new" />}>
              <Plus className="mr-1 h-4 w-4" />
              Proposal
            </Button>
          )}
          {hasPermission(role, "invoices:create") && (
            <Button size="sm" render={<Link href="/invoices/new" />}>
              <Plus className="mr-1 h-4 w-4" />
              Invoice
            </Button>
          )}
        </div>
      </div>

      {canViewInvoices && (
        <OverdueAlertBanner invoices={overdueInvoices} />
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title="Total Clients"
          value={String(stats.totalClients)}
          icon={Users}
        />
        <StatCard
          title="Proposals"
          value={String(stats.totalProposals)}
          icon={FileText}
        />
        <StatCard
          title="Pending Approvals"
          value={String(stats.pendingApprovals)}
          icon={Clock}
          description="Awaiting owner review"
        />
        <StatCard
          title="Accepted Proposals"
          value={String(stats.acceptedProposals)}
          icon={CheckCircle2}
        />
      </div>

      {canViewFinancial && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard
            title="Total Invoiced"
            value={formatCurrency(stats.totalInvoicedPaise)}
            icon={Receipt}
          />
          <StatCard
            title="Payments Received"
            value={formatCurrency(stats.paymentsReceivedPaise)}
            icon={CreditCard}
          />
          <StatCard
            title="Outstanding"
            value={formatCurrency(stats.outstandingPaise)}
            icon={TrendingUp}
          />
          <StatCard
            title="Overdue Invoices"
            value={String(stats.overdueInvoices)}
            icon={AlertCircle}
          />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent Proposals</CardTitle>
            {hasPermission(role, "proposals:view_all") && (
              <Link
                href="/proposals"
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                View all <ArrowRight className="inline h-3 w-3" />
              </Link>
            )}
          </CardHeader>
          <CardContent>
            {recentProposals.length === 0 ? (
              <div className="flex h-32 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
                <p>No proposals yet.</p>
                {hasPermission(role, "proposals:create") && (
                  <Button variant="outline" size="sm" render={<Link href="/proposals/new" />}>
                    Create your first proposal
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {recentProposals.map((proposal) => (
                  <Link
                    key={proposal.id}
                    href={`/proposals/${proposal.id}`}
                    className="flex items-center justify-between rounded-md border border-border p-3 transition-colors hover:bg-muted/50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {proposal.project_title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {resolveOne(proposal.client)?.client_name ?? "No client"} &middot;{" "}
                        {formatDate(proposal.created_at)}
                      </p>
                    </div>
                    <div className="ml-3 flex shrink-0 flex-col items-end gap-0.5 sm:flex-row sm:items-center sm:gap-2">
                      <span className="text-sm font-medium">
                        {formatCurrency(proposal.total_paise)}
                      </span>
                      <Badge variant={statusColors[proposal.status] ?? "secondary"}>
                        {proposal.status.replace(/_/g, " ")}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent Invoices</CardTitle>
            {hasPermission(role, "invoices:view") && (
              <Link
                href="/invoices"
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                View all <ArrowRight className="inline h-3 w-3" />
              </Link>
            )}
          </CardHeader>
          <CardContent>
            {recentInvoices.length === 0 ? (
              <div className="flex h-32 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
                <p>No invoices yet.</p>
                {hasPermission(role, "invoices:create") && (
                  <Button variant="outline" size="sm" render={<Link href="/invoices/new" />}>
                    Create your first invoice
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {recentInvoices.map((invoice) => (
                  <Link
                    key={invoice.id}
                    href={`/invoices/${invoice.id}`}
                    className="flex items-center justify-between rounded-md border border-border p-3 transition-colors hover:bg-muted/50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {invoice.invoice_number ?? "Draft"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {resolveOne(invoice.client)?.client_name ?? "No client"} &middot;{" "}
                        {formatDate(invoice.invoice_date)}
                      </p>
                    </div>
                    <div className="ml-3 flex shrink-0 flex-col items-end gap-0.5 sm:flex-row sm:items-center sm:gap-2">
                      <span className="text-sm font-medium">
                        {formatCurrency(invoice.grand_total_paise)}
                      </span>
                      <Badge variant={statusColors[invoice.status] ?? "secondary"}>
                        {invoice.status.replace(/_/g, " ")}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

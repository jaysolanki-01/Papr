import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminCompanyDetail } from "@/app/actions/admin";
import {
  ArrowLeft,
  Users,
  Receipt,
  FileText,
  User,
  TrendingUp,
  Building2,
} from "lucide-react";

function formatRupees(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const ROLE_LABELS: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  employee: "Employee",
  accountant: "Accountant",
};

const INVOICE_STATUS_COLOR: Record<string, string> = {
  draft: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  issued: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  partially_paid: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  paid: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
  overdue: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  cancelled: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-500",
};

const PROPOSAL_STATUS_COLOR: Record<string, string> = {
  draft: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  sent: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  accepted: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
  rejected: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  pending_approval: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  approved: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  expired: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-500",
  cancelled: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-500",
  changes_requested: "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300",
};

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AdminCompanyDetailPage({ params }: Props) {
  const { id } = await params;

  let detail;
  try {
    detail = await getAdminCompanyDetail(id);
  } catch {
    notFound();
  }

  const { company, users, invoices, proposals, clients, revenue_paise } =
    detail;

  const invoiceStatusMap = invoices.reduce<Record<string, number>>(
    (acc, inv) => {
      acc[inv.status] = (acc[inv.status] ?? 0) + 1;
      return acc;
    },
    {}
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Link
          href="/admin/companies"
          className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground transition-colors shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-foreground">{company.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            {company.gstin && <span>GSTIN: {company.gstin}</span>}
            {company.city && company.state && (
              <span>
                {company.city}, {company.state}
              </span>
            )}
            <span>Joined {formatDate(company.created_at)}</span>
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Users", value: users.length, Icon: Users },
          { label: "Clients", value: clients.length, Icon: Building2 },
          { label: "Invoices", value: invoices.length, Icon: Receipt },
          { label: "Proposals", value: proposals.length, Icon: FileText },
        ].map(({ label, value, Icon }) => (
          <div
            key={label}
            className="rounded-xl border border-border bg-card p-4"
          >
            <div className="flex items-center gap-2 text-muted-foreground">
              <Icon className="h-4 w-4" />
              <span className="text-xs">{label}</span>
            </div>
            <p className="mt-1 text-xl font-bold text-foreground">{value}</p>
          </div>
        ))}
      </div>

      {/* Revenue */}
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-5 flex items-center gap-4">
        <div className="rounded-lg bg-primary/10 p-2.5">
          <TrendingUp className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Total Revenue Collected</p>
          <p className="text-2xl font-bold text-primary">{formatRupees(revenue_paise)}</p>
        </div>
        <div className="ml-auto hidden sm:flex flex-wrap gap-2">
          {Object.entries(invoiceStatusMap).map(([status, count]) => (
            <span
              key={status}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                INVOICE_STATUS_COLOR[status] ?? ""
              }`}
            >
              {count} {status.replace("_", " ")}
            </span>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Users */}
        <div className="rounded-xl border border-border bg-card">
          <div className="border-b border-border px-5 py-4">
            <h2 className="font-semibold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              Team Members
            </h2>
          </div>
          <div className="divide-y divide-border/50">
            {users.map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between px-5 py-3"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">
                    {user.full_name.slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {user.full_name}
                    </p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                  </div>
                </div>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  {ROLE_LABELS[user.role] ?? user.role}
                </span>
              </div>
            ))}
            {users.length === 0 && (
              <p className="px-5 py-6 text-center text-sm text-muted-foreground">
                No users
              </p>
            )}
          </div>
        </div>

        {/* Clients */}
        <div className="rounded-xl border border-border bg-card">
          <div className="border-b border-border px-5 py-4">
            <h2 className="font-semibold text-foreground flex items-center gap-2">
              <User className="h-4 w-4 text-muted-foreground" />
              Clients
            </h2>
          </div>
          <div className="divide-y divide-border/50 max-h-64 overflow-y-auto">
            {clients.slice(0, 20).map((client) => (
              <div
                key={client.id}
                className="flex items-center justify-between px-5 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {client.client_name}
                  </p>
                  {client.company_name && (
                    <p className="text-xs text-muted-foreground">
                      {client.company_name}
                    </p>
                  )}
                </div>
                {client.city && (
                  <span className="text-xs text-muted-foreground">
                    {client.city}
                  </span>
                )}
              </div>
            ))}
            {clients.length === 0 && (
              <p className="px-5 py-6 text-center text-sm text-muted-foreground">
                No clients
              </p>
            )}
          </div>
          {clients.length > 20 && (
            <div className="border-t border-border/50 px-5 py-2 text-xs text-muted-foreground">
              Showing 20 of {clients.length}
            </div>
          )}
        </div>
      </div>

      {/* Invoices table */}
      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-semibold text-foreground flex items-center gap-2">
            <Receipt className="h-4 w-4 text-muted-foreground" />
            Invoices
            <span className="ml-auto text-xs text-muted-foreground font-normal">
              {invoices.length} total
            </span>
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="px-5 py-2.5 text-left text-xs font-medium text-muted-foreground">
                  Invoice #
                </th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                  Client
                </th>
                <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">
                  Amount
                </th>
                <th className="px-4 py-2.5 text-center text-xs font-medium text-muted-foreground">
                  Status
                </th>
                <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">
                  Date
                </th>
              </tr>
            </thead>
            <tbody>
              {invoices.slice(0, 30).map((inv) => (
                <tr
                  key={inv.id}
                  className="border-b border-border/50 last:border-0 hover:bg-muted/30"
                >
                  <td className="px-5 py-2.5 font-mono text-xs text-foreground">
                    {inv.invoice_number ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 text-foreground">
                    {inv.client_name_snapshot}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-foreground">
                    {formatRupees(inv.grand_total_paise)}
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        INVOICE_STATUS_COLOR[inv.status] ?? ""
                      }`}
                    >
                      {inv.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right text-muted-foreground text-xs">
                    {formatDate(inv.invoice_date)}
                  </td>
                </tr>
              ))}
              {invoices.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-muted-foreground"
                  >
                    No invoices yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {invoices.length > 30 && (
            <div className="border-t border-border/50 px-5 py-2 text-xs text-muted-foreground">
              Showing 30 of {invoices.length}
            </div>
          )}
        </div>
      </div>

      {/* Proposals table */}
      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-semibold text-foreground flex items-center gap-2">
            <FileText className="h-4 w-4 text-muted-foreground" />
            Proposals
            <span className="ml-auto text-xs text-muted-foreground font-normal">
              {proposals.length} total
            </span>
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="px-5 py-2.5 text-left text-xs font-medium text-muted-foreground">
                  Proposal #
                </th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                  Project
                </th>
                <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">
                  Value
                </th>
                <th className="px-4 py-2.5 text-center text-xs font-medium text-muted-foreground">
                  Status
                </th>
                <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">
                  Date
                </th>
              </tr>
            </thead>
            <tbody>
              {proposals.slice(0, 30).map((p) => (
                <tr
                  key={p.id}
                  className="border-b border-border/50 last:border-0 hover:bg-muted/30"
                >
                  <td className="px-5 py-2.5 font-mono text-xs text-foreground">
                    {p.proposal_number ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 text-foreground max-w-[200px] truncate">
                    {p.project_title}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-foreground">
                    {formatRupees(p.total_paise)}
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        PROPOSAL_STATUS_COLOR[p.status] ?? ""
                      }`}
                    >
                      {p.status.replace(/_/g, " ")}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right text-muted-foreground text-xs">
                    {formatDate(p.proposal_date)}
                  </td>
                </tr>
              ))}
              {proposals.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-muted-foreground"
                  >
                    No proposals yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {proposals.length > 30 && (
            <div className="border-t border-border/50 px-5 py-2 text-xs text-muted-foreground">
              Showing 30 of {proposals.length}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

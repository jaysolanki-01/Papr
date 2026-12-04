import Link from "next/link";
import { getAdminOverview } from "@/app/actions/admin";
import { Building2, Users, FileText, Receipt, TrendingUp } from "lucide-react";

function formatRupees(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

function StatCard({
  label,
  value,
  icon: Icon,
  sub,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  sub?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-bold text-foreground">{value}</p>
          {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
        </div>
        <div className="rounded-lg bg-primary/10 p-2">
          <Icon className="h-5 w-5 text-primary" />
        </div>
      </div>
    </div>
  );
}

export default async function AdminOverviewPage() {
  const { stats, companies } = await getAdminOverview();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Platform Overview</h1>
        <p className="text-sm text-muted-foreground">
          All companies and their activity across the platform
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Companies"
          value={stats.company_count}
          icon={Building2}
        />
        <StatCard
          label="Total Users"
          value={stats.total_users}
          icon={Users}
          sub="across all companies"
        />
        <StatCard
          label="Total Invoices"
          value={stats.total_invoices}
          icon={Receipt}
        />
        <StatCard
          label="Total Revenue"
          value={formatRupees(stats.total_revenue_paise)}
          icon={TrendingUp}
          sub="paid invoices"
        />
      </div>

      {/* Companies table */}
      <div className="rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="font-semibold text-foreground">All Companies</h2>
          <Link
            href="/admin/companies"
            className="text-xs text-primary hover:underline"
          >
            View all →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="px-5 py-3 text-left text-xs font-medium text-muted-foreground">
                  Company
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground">
                  Users
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground">
                  Invoices
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground">
                  Proposals
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground">
                  Revenue
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground">
                  Since
                </th>
              </tr>
            </thead>
            <tbody>
              {companies.map(({ company, ...s }) => (
                <tr
                  key={company.id}
                  className="border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors"
                >
                  <td className="px-5 py-3">
                    <Link
                      href={`/admin/companies/${company.id}`}
                      className="font-medium text-foreground hover:text-primary transition-colors"
                    >
                      {company.name}
                    </Link>
                    {s.owner_email && (
                      <p className="text-xs text-muted-foreground">
                        {s.owner_email}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground">
                    {s.user_count}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground">
                    {s.invoice_count}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground">
                    {s.proposal_count}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground">
                    {formatRupees(s.total_revenue_paise)}
                  </td>
                  <td className="px-4 py-3 text-right text-muted-foreground">
                    {new Date(company.created_at).toLocaleDateString("en-IN", {
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                </tr>
              ))}
              {companies.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-8 text-center text-muted-foreground"
                  >
                    No companies yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

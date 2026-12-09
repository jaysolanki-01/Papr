import Link from "next/link";
import { getAdminOverview } from "@/app/actions/admin";
import { Building2, Users, Receipt, FileText, ArrowRight } from "lucide-react";

function formatRupees(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

export default async function AdminCompaniesPage() {
  const { companies } = await getAdminOverview();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Companies</h1>
        <p className="text-sm text-muted-foreground">
          {companies.length} compan{companies.length === 1 ? "y" : "ies"} on the
          platform
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {companies.map(({ company, ...s }) => (
          <Link
            key={company.id}
            href={`/admin/companies/${company.id}`}
            className="group rounded-xl border border-border bg-card p-5 hover:border-primary/40 hover:shadow-sm transition-all duration-150"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary font-semibold text-sm">
                  {company.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="font-semibold text-foreground leading-tight group-hover:text-primary transition-colors">
                    {company.name}
                  </p>
                  {s.owner_email && (
                    <p className="text-xs text-muted-foreground">
                      {s.owner_email}
                    </p>
                  )}
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-primary transition-colors" />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-muted/50 px-3 py-2">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Users className="h-3 w-3" />
                  <span className="text-xs">Users</span>
                </div>
                <p className="mt-0.5 text-sm font-semibold text-foreground">
                  {s.user_count}
                </p>
              </div>
              <div className="rounded-lg bg-muted/50 px-3 py-2">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Receipt className="h-3 w-3" />
                  <span className="text-xs">Invoices</span>
                </div>
                <p className="mt-0.5 text-sm font-semibold text-foreground">
                  {s.invoice_count}
                </p>
              </div>
              <div className="rounded-lg bg-muted/50 px-3 py-2">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <FileText className="h-3 w-3" />
                  <span className="text-xs">Proposals</span>
                </div>
                <p className="mt-0.5 text-sm font-semibold text-foreground">
                  {s.proposal_count}
                </p>
              </div>
              <div className="rounded-lg bg-muted/50 px-3 py-2">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Building2 className="h-3 w-3" />
                  <span className="text-xs">Clients</span>
                </div>
                <p className="mt-0.5 text-sm font-semibold text-foreground">
                  {s.client_count}
                </p>
              </div>
            </div>

            <div className="mt-3 rounded-lg bg-primary/5 px-3 py-2 flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Revenue collected</span>
              <span className="text-sm font-bold text-primary">
                {formatRupees(s.total_revenue_paise)}
              </span>
            </div>

            <p className="mt-2 text-[10px] text-muted-foreground/60">
              Joined{" "}
              {new Date(company.created_at).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </p>
          </Link>
        ))}

        {companies.length === 0 && (
          <div className="col-span-full rounded-xl border border-border bg-card px-5 py-16 text-center">
            <Building2 className="mx-auto h-10 w-10 text-muted-foreground/30" />
            <p className="mt-3 text-muted-foreground">No companies yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}

import { connection } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import { getInvoices } from "@/app/actions/invoices";
import { InvoiceList } from "@/components/invoices/invoice-list";
import type { UserRole } from "@/types";

export const instant = false;

export default async function InvoicesPage() {
  await connection();

  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;

  const invoices = await getInvoices();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Invoices</h1>
        <p className="text-sm text-muted-foreground">
          Create, issue, and track client invoices.
        </p>
      </div>
      <InvoiceList
        invoices={invoices}
        canCreate={hasPermission(role, "invoices:create")}
      />
    </div>
  );
}

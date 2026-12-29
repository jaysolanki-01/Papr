import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePermission, getAuthenticatedProfile } from "@/lib/auth/guard";
import { getClients } from "@/app/actions/clients";
import { InvoiceForm } from "@/components/invoices/invoice-form";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function NewInvoicePage() {
  const profile = await requirePermission("invoices:create");
  const admin = createAdminClient();

  const [clients, companyRes] = await Promise.all([
    getClients(),
    admin.from("companies").select("state_code").eq("id", profile.company_id).single(),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/invoices"
          className="rounded-md p-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            New Invoice
          </h1>
          <p className="text-sm text-muted-foreground">
            Create a new client invoice.
          </p>
        </div>
      </div>
      <InvoiceForm clients={clients} companyStateCode={companyRes.data?.state_code ?? null} />
    </div>
  );
}

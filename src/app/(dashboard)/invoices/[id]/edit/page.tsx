import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/guard";
import { getInvoice, getInvoiceItems } from "@/app/actions/invoices";
import { getClients } from "@/app/actions/clients";
import { InvoiceForm } from "@/components/invoices/invoice-form";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Invoice } from "@/types";

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const profile = await requirePermission("invoices:edit_draft");
  const admin = createAdminClient();

  const [invoice, items, clients, companyRes] = await Promise.all([
    getInvoice(id),
    getInvoiceItems(id),
    getClients(),
    admin.from("companies").select("state_code").eq("id", profile.company_id).single(),
  ]);

  if (invoice.status !== "draft") {
    redirect(`/invoices/${id}`);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href={`/invoices/${id}`}
          className="rounded-md p-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Edit Invoice
          </h1>
          <p className="text-sm text-muted-foreground">
            {invoice.client_name_snapshot}
          </p>
        </div>
      </div>
      <InvoiceForm
        invoice={invoice as unknown as Invoice}
        existingItems={items}
        clients={clients}
        companyStateCode={companyRes.data?.state_code ?? null}
      />
    </div>
  );
}

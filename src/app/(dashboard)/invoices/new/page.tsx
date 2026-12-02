import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth/guard";
import { getClients } from "@/app/actions/clients";
import { InvoiceForm } from "@/components/invoices/invoice-form";

export const instant = false;

export default async function NewInvoicePage() {
  await connection();
  await requirePermission("invoices:create");

  const clients = await getClients();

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
      <InvoiceForm clients={clients} />
    </div>
  );
}

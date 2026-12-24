import { getClientsForSelect } from "@/app/actions/recurring";
import { RecurringForm } from "@/components/recurring/recurring-form";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata = { title: "New Recurring Invoice" };

export default async function NewRecurringPage() {
  const clients = await getClientsForSelect();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/recurring" className="rounded-md p-1 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">New Recurring Invoice</h1>
          <p className="text-sm text-muted-foreground">
            Set a schedule and invoices will be generated automatically.
          </p>
        </div>
      </div>

      <RecurringForm clients={clients} />
    </div>
  );
}

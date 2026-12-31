import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth/guard";
import { createClientAction, getCompanyGstin } from "@/app/actions/clients";
import { ClientForm } from "@/components/clients/client-form";

export default async function NewClientPage() {
  await requirePermission("clients:create");
  const companyGstin = await getCompanyGstin().catch(() => null);

  async function handleCreate(
    _state: { error?: string },
    formData: FormData
  ): Promise<{ error?: string }> {
    "use server";
    return createClientAction(formData);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/clients"
          className="rounded-md p-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">New Client</h1>
          <p className="text-sm text-muted-foreground">
            Add a new client to your directory.
          </p>
        </div>
      </div>
      <ClientForm
        action={handleCreate}
        cancelHref="/clients"
        companyGstin={companyGstin ?? undefined}
      />
    </div>
  );
}

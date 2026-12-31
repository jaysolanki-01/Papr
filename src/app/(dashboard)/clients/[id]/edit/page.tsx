import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth/guard";
import { getClient, updateClientAction, getCompanyGstin } from "@/app/actions/clients";
import { ClientForm } from "@/components/clients/client-form";

export default async function EditClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  await requirePermission("clients:edit");
  const [client, companyGstin] = await Promise.all([
    getClient(id),
    getCompanyGstin().catch(() => null),
  ]);

  async function handleUpdate(
    _state: { error?: string },
    formData: FormData
  ): Promise<{ error?: string }> {
    "use server";
    return updateClientAction(id, formData);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href={`/clients/${id}`}
          className="rounded-md p-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Edit Client
          </h1>
          <p className="text-sm text-muted-foreground">
            Update {client.client_name}&apos;s information.
          </p>
        </div>
      </div>
      <ClientForm
        client={client}
        action={handleUpdate}
        cancelHref={`/clients/${id}`}
        companyGstin={companyGstin ?? undefined}
      />
    </div>
  );
}

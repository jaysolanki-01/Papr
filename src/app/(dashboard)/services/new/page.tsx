import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth/guard";
import { createServiceAction } from "@/app/actions/services";
import { ServiceForm } from "@/components/services/service-form";

export const instant = false;

export default async function NewServicePage() {
  await connection();
  await requirePermission("services:manage");

  async function handleCreate(
    _state: { error?: string },
    formData: FormData
  ): Promise<{ error?: string }> {
    "use server";
    return createServiceAction(formData);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/services"
          className="rounded-md p-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            New Service
          </h1>
          <p className="text-sm text-muted-foreground">
            Add a new service to your catalogue.
          </p>
        </div>
      </div>
      <ServiceForm action={handleCreate} />
    </div>
  );
}

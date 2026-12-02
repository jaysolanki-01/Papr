import { connection } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import { getClients } from "@/app/actions/clients";
import { ClientList } from "@/components/clients/client-list";
import type { UserRole } from "@/types";

export const instant = false;

export default async function ClientsPage() {
  await connection();

  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;
  const clients = await getClients();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Clients</h1>
        <p className="text-sm text-muted-foreground">
          Manage your client directory.
        </p>
      </div>
      <ClientList
        clients={clients}
        canCreate={hasPermission(role, "clients:create")}
        canEdit={hasPermission(role, "clients:edit")}
        canArchive={hasPermission(role, "clients:archive")}
      />
    </div>
  );
}

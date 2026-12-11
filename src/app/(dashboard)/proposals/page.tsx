import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import { getProposals } from "@/app/actions/proposals";
import { getClients } from "@/app/actions/clients";
import { ProposalList } from "@/components/proposals/proposal-list";
import type { UserRole } from "@/types";

export default async function ProposalsPage() {

  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;

  const [proposals, clients] = await Promise.all([getProposals(), getClients()]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Proposals</h1>
        <p className="text-sm text-muted-foreground">
          Create, track, and manage client proposals.
        </p>
      </div>
      <ProposalList
        proposals={proposals}
        canCreate={hasPermission(role, "proposals:create")}
        isOwner={role === "owner" || role === "super_admin"}
        clients={clients}
      />
    </div>
  );
}

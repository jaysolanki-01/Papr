import { connection } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import { getProposals } from "@/app/actions/proposals";
import { ProposalList } from "@/components/proposals/proposal-list";
import type { UserRole } from "@/types";

export const instant = false;

export default async function ProposalsPage() {
  await connection();

  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;

  const proposals = await getProposals();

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
      />
    </div>
  );
}

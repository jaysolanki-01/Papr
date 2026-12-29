import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth/guard";
import { getClients } from "@/app/actions/clients";
import { getServices } from "@/app/actions/services";
import { getProposalDefaults, listProposalTemplates } from "@/app/actions/proposal-templates";
import { hasPermission } from "@/lib/permissions/roles";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import type { UserRole } from "@/types";
import { ProposalForm } from "@/components/proposals/proposal-form";

export default async function NewProposalPage() {
  await requirePermission("proposals:create");

  const [clients, services, templates, defaults, profile] = await Promise.all([
    getClients(),
    getServices(),
    listProposalTemplates(),
    getProposalDefaults(),
    getAuthenticatedProfile(),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/proposals"
          className="rounded-md p-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            New Proposal
          </h1>
          <p className="text-sm text-muted-foreground">
            Create a new client proposal.
          </p>
        </div>
      </div>
      <ProposalForm
        clients={clients}
        services={services}
        templates={templates}
        defaults={defaults}
        canSaveDefaults={hasPermission(profile.role as UserRole, "settings:documents")}
      />
    </div>
  );
}

import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth/guard";
import { getProposal, getProposalItems } from "@/app/actions/proposals";
import { getClients } from "@/app/actions/clients";
import { getServices } from "@/app/actions/services";
import { ProposalForm } from "@/components/proposals/proposal-form";
import { redirect } from "next/navigation";
import type { Proposal } from "@/types";

export const instant = false;

export default async function EditProposalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;

  await requirePermission("proposals:edit_draft");

  const [proposal, items, clients, services] = await Promise.all([
    getProposal(id),
    getProposalItems(id),
    getClients(),
    getServices(),
  ]);

  if (proposal.status !== "draft" && proposal.status !== "changes_requested") {
    redirect(`/proposals/${id}`);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href={`/proposals/${id}`}
          className="rounded-md p-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Edit Proposal
          </h1>
          <p className="text-sm text-muted-foreground">
            {proposal.project_title}
          </p>
        </div>
      </div>
      <ProposalForm
        proposal={proposal as unknown as Proposal}
        existingItems={items}
        clients={clients}
        services={services}
      />
    </div>
  );
}

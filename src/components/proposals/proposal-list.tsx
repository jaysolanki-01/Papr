"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Plus, Trash2, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/calculations/money";
import { formatDate } from "@/lib/utils/dates";
import { deleteProposal } from "@/app/actions/proposals";
import type { ProposalWithClient } from "@/app/actions/proposals";
import { ImportProposalDialog } from "./import-proposal-dialog";
import type { Client } from "@/types";

function resolveOne<T>(val: T[] | T | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

const statusColors: Record<
  string,
  "default" | "secondary" | "outline" | "destructive"
> = {
  draft: "secondary",
  pending_approval: "outline",
  approved: "default",
  sent: "default",
  accepted: "default",
  rejected: "destructive",
  cancelled: "destructive",
  expired: "secondary",
  changes_requested: "outline",
};

interface ProposalListProps {
  proposals: ProposalWithClient[];
  canCreate: boolean;
  isOwner?: boolean;
  clients?: Client[];
}

export function ProposalList({ proposals, canCreate, isOwner = false, clients = [] }: ProposalListProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [importOpen, setImportOpen] = useState(false);

  function handleDelete(id: string) {
    setDeletingId(id);
    startTransition(async () => {
      await deleteProposal(id);
      setDeletingId(null);
      router.refresh();
    });
  }

  const filtered = proposals.filter((p) => {
    if (statusFilter !== "all" && p.status !== statusFilter) return false;

    if (search) {
      const term = search.toLowerCase();
      return (
        p.project_title.toLowerCase().includes(term) ||
        (p.proposal_number?.toLowerCase().includes(term) ?? false) ||
        (resolveOne(p.client)?.client_name?.toLowerCase().includes(term) ?? false)
      );
    }

    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search proposals..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex h-8 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="pending_approval">Pending Approval</option>
            <option value="approved">Approved</option>
            <option value="changes_requested">Changes Requested</option>
            <option value="sent">Sent</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </select>
          {canCreate && (
            <>
              <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                <Upload className="mr-1 h-4 w-4" />
                Import
              </Button>
              <Button size="sm" render={<Link href="/proposals/new" />}>
                <Plus className="mr-1 h-4 w-4" />
                New Proposal
              </Button>
            </>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex h-48 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            {search || statusFilter !== "all" ? (
              <p>No proposals match your filters.</p>
            ) : (
              <>
                <p>No proposals yet.</p>
                {canCreate && (
                  <Button
                    variant="outline"
                    size="sm"
                    render={<Link href="/proposals/new" />}
                  >
                    Create your first proposal
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((proposal) => (
            <div
              key={proposal.id}
              className="flex items-center rounded-md border border-border transition-colors hover:bg-muted/50"
            >
              <Link
                href={`/proposals/${proposal.id}`}
                className="flex flex-1 items-center justify-between p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 truncate text-sm font-medium">
                      {proposal.project_title}
                    </p>
                    <Badge
                      variant={statusColors[proposal.status] ?? "secondary"}
                      className="shrink-0"
                    >
                      {proposal.status.replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {resolveOne(proposal.client)?.client_name ?? "No client"}
                    {proposal.proposal_number &&
                      ` · ${proposal.proposal_number}`}
                    {" · "}
                    {formatDate(proposal.proposal_date)}
                  </p>
                </div>
                <div className="ml-4 text-right">
                  <p className="text-sm font-medium">
                    {formatCurrency(proposal.total_paise)}
                  </p>
                </div>
              </Link>
              {isOwner && (
                <button
                  onClick={() => handleDelete(proposal.id)}
                  disabled={pending && deletingId === proposal.id}
                  className="mr-2 shrink-0 rounded p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                  title="Move to Trash"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {filtered.length} proposal{filtered.length !== 1 ? "s" : ""}
      </p>

      <ImportProposalDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        clients={clients}
      />
    </div>
  );
}

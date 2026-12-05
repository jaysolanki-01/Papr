"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/calculations/money";
import { formatDate } from "@/lib/utils/dates";
import type { ProposalWithClient } from "@/app/actions/proposals";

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
}

export function ProposalList({ proposals, canCreate }: ProposalListProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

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
        <div className="flex items-center gap-2">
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
            <Button size="sm" render={<Link href="/proposals/new" />}>
              <Plus className="mr-1 h-4 w-4" />
              New Proposal
            </Button>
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
            <Link
              key={proposal.id}
              href={`/proposals/${proposal.id}`}
              className="flex items-center justify-between rounded-md border border-border p-4 transition-colors hover:bg-muted/50"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium">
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
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {filtered.length} proposal{filtered.length !== 1 ? "s" : ""}
      </p>
    </div>
  );
}

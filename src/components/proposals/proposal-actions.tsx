"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import {
  submitProposal,
  approveProposal,
  rejectProposal,
  requestChanges,
  markProposalSent,
  markProposalAccepted,
  cancelProposal,
} from "@/app/actions/proposals";
import type { ProposalStatus, UserRole } from "@/types";

interface ProposalActionsProps {
  proposalId: string;
  status: ProposalStatus;
  role: UserRole;
  canSubmit: boolean;
  canMarkSent: boolean;
}

export function ProposalActions({
  proposalId,
  status,
  role,
  canSubmit,
  canMarkSent,
}: ProposalActionsProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [changeNotes, setChangeNotes] = useState("");

  function handleAction(action: () => Promise<{ error?: string }>) {
    startTransition(async () => {
      const result = await action();
      if (result.error) {
        setError(result.error);
      } else {
        setError("");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-3">
      {error && (
        <p className="text-sm text-destructive">{error}</p>
      )}

      <div className="flex flex-wrap gap-2">
        {(status === "draft" || status === "changes_requested") && canSubmit && (
          <Button
            size="sm"
            onClick={() => handleAction(() => submitProposal(proposalId))}
            disabled={pending}
          >
            Submit for Approval
          </Button>
        )}

        {status === "pending_approval" && role === "owner" && (
          <>
            <Button
              size="sm"
              onClick={() => handleAction(() => approveProposal(proposalId))}
              disabled={pending}
            >
              Approve
            </Button>

            <Dialog>
              <DialogTrigger render={<Button variant="outline" size="sm" />}>
                Request Changes
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Request Changes</DialogTitle>
                </DialogHeader>
                <Textarea
                  value={changeNotes}
                  onChange={(e) => setChangeNotes(e.target.value)}
                  placeholder="Describe the changes needed..."
                  rows={4}
                />
                <div className="flex justify-end gap-2">
                  <DialogClose>
                    <Button variant="outline" size="sm">
                      Cancel
                    </Button>
                  </DialogClose>
                  <Button
                    size="sm"
                    onClick={() => {
                      handleAction(() =>
                        requestChanges(proposalId, changeNotes)
                      );
                    }}
                    disabled={pending || !changeNotes.trim()}
                  >
                    Send Feedback
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            <Dialog>
              <DialogTrigger
                render={<Button variant="destructive" size="sm" />}
              >
                Reject
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Reject Proposal</DialogTitle>
                </DialogHeader>
                <Textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Reason for rejection..."
                  rows={3}
                />
                <div className="flex justify-end gap-2">
                  <DialogClose>
                    <Button variant="outline" size="sm">
                      Cancel
                    </Button>
                  </DialogClose>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      handleAction(() =>
                        rejectProposal(proposalId, rejectReason)
                      );
                    }}
                    disabled={pending}
                  >
                    Reject
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </>
        )}

        {status === "approved" && canMarkSent && (
          <Button
            size="sm"
            onClick={() => handleAction(() => markProposalSent(proposalId))}
            disabled={pending}
          >
            Mark as Sent
          </Button>
        )}

        {status === "sent" && canMarkSent && (
          <Button
            size="sm"
            onClick={() =>
              handleAction(() => markProposalAccepted(proposalId))
            }
            disabled={pending}
          >
            Mark as Accepted
          </Button>
        )}

        {role === "owner" &&
          status !== "cancelled" &&
          status !== "accepted" && (
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => handleAction(() => cancelProposal(proposalId))}
              disabled={pending}
            >
              Cancel Proposal
            </Button>
          )}
      </div>
    </div>
  );
}

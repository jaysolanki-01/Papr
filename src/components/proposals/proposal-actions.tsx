"use client";

import { useState, useTransition } from "react";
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
import { Mail, MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  submitProposal,
  approveProposal,
  rejectProposal,
  requestChanges,
  markProposalSent,
  markProposalAccepted,
  cancelProposal,
  convertProposalToInvoice,
  deleteProposal,
  sendProposalByEmail,
} from "@/app/actions/proposals";
import type { ProposalStatus, UserRole } from "@/types";

interface ProposalActionsProps {
  proposalId: string;
  status: ProposalStatus;
  role: UserRole;
  canSubmit: boolean;
  canMarkSent: boolean;
  canConvert: boolean;
  hasInvoice: boolean;
  clientEmail?: string | null;
  clientPhone?: string | null;
  projectTitle?: string;
  proposalNumber?: string | null;
  companyName?: string;
}

export function ProposalActions({
  proposalId,
  status,
  role,
  canSubmit,
  canMarkSent,
  canConvert,
  hasInvoice,
  clientEmail,
  clientPhone,
  projectTitle = "Proposal",
  proposalNumber,
  companyName = "",
}: ProposalActionsProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [changeNotes, setChangeNotes] = useState("");

  function handleAction(action: () => Promise<{ error?: string; success?: boolean } | void>, successMsg?: string) {
    startTransition(async () => {
      const result = await action();
      if (result && "error" in result && result.error) {
        setError(result.error);
        setSuccess("");
      } else {
        setError("");
        if (successMsg) setSuccess(successMsg);
      }
    });
  }

  const whatsappUrl = (() => {
    if (!clientPhone) return null;
    const phone = clientPhone.replace(/\D/g, "");
    const ref = proposalNumber ? `Proposal ${proposalNumber}` : "a proposal";
    const msg = encodeURIComponent(
      `Hi, please find ${ref} for "${projectTitle}" from ${companyName}. Kindly review at your earliest convenience.`
    );
    return `https://wa.me/${phone}?text=${msg}`;
  })();

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-destructive">{error}</p>}
      {success && <p className="text-sm text-emerald-600">{success}</p>}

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

        {canConvert && !["cancelled", "rejected"].includes(status) && (
          hasInvoice ? (
            <Button size="sm" variant="outline" disabled>
              Invoice Created
            </Button>
          ) : (
            <Button
              size="sm"
              variant="default"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => handleAction(() => convertProposalToInvoice(proposalId))}
              disabled={pending}
            >
              Convert to Invoice
            </Button>
          )
        )}

        {/* Send by Email */}
        {clientEmail && (
          <Dialog>
            <DialogTrigger render={<Button variant="outline" size="sm" />}>
              <Mail className="mr-1 h-4 w-4" />
              Send by Email
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Send Proposal by Email</DialogTitle>
              </DialogHeader>
              <p className="text-sm text-muted-foreground">
                The proposal PDF will be sent to <strong>{clientEmail}</strong>.
              </p>
              <div className="flex justify-end gap-2">
                <DialogClose>
                  <Button variant="outline" size="sm">Cancel</Button>
                </DialogClose>
                <Button
                  size="sm"
                  onClick={() =>
                    handleAction(
                      () => sendProposalByEmail(proposalId),
                      "Proposal sent successfully!"
                    )
                  }
                  disabled={pending}
                >
                  Send Email
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* Send on WhatsApp */}
        {whatsappUrl && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open(whatsappUrl, "_blank")}
          >
            <MessageCircle className="mr-1 h-4 w-4" />
            WhatsApp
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

        {role === "owner" && (
          <Dialog>
            <DialogTrigger
              render={<Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" />}
            >
              Move to Trash
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Move Proposal to Trash</DialogTitle>
              </DialogHeader>
              <p className="text-sm text-muted-foreground">
                This proposal will be moved to trash. You can restore it from the Trash page.
              </p>
              <div className="flex justify-end gap-2">
                <DialogClose>
                  <Button variant="outline" size="sm">
                    Cancel
                  </Button>
                </DialogClose>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleAction(() => deleteProposal(proposalId))}
                  disabled={pending}
                >
                  Move to Trash
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </div>
  );
}

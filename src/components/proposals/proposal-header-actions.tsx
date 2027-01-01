"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Pencil, Mail, MessageCircle, CheckCircle2, Eye, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import { sendProposalByEmail, markProposalAccepted, duplicateProposal } from "@/app/actions/proposals";

interface ProposalHeaderActionsProps {
  proposalId: string;
  canEdit: boolean;
  proposalStatus: string;
  clientEmail?: string | null;
  clientPhone?: string | null;
  projectTitle?: string;
  proposalNumber?: string | null;
  companyName?: string;
  approvalToken?: string | null;
}

const ACCEPTABLE_STATUSES = ["draft", "pending_approval", "approved", "sent", "changes_requested"];

export function ProposalHeaderActions({
  proposalId,
  canEdit,
  proposalStatus,
  clientEmail,
  clientPhone,
  projectTitle = "Proposal",
  proposalNumber,
  companyName = "",
  approvalToken,
}: ProposalHeaderActionsProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [emailStatus, setEmailStatus] = useState<"idle" | "sent" | "error">("idle");
  const [emailError, setEmailError] = useState("");
  const [dupError, setDupError] = useState("");
  const [acceptStatus, setAcceptStatus] = useState<"idle" | "done" | "error">("idle");

  const canAccept = ACCEPTABLE_STATUSES.includes(proposalStatus);

  const whatsappUrl = (() => {
    if (!clientPhone) return null;
    const phone = clientPhone.replace(/\D/g, "");
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://app.paprnow.in";
    const pdfUrl = approvalToken
      ? `${appUrl}/api/proposals/${proposalId}/pdf?token=${approvalToken}`
      : null;
    const ref = proposalNumber ? `Proposal ${proposalNumber}` : "a proposal";
    const lines = [
      `Hi, please find ${ref} for "${projectTitle}" from ${companyName}.`,
      pdfUrl ? `View Proposal: ${pdfUrl}` : "Kindly review at your earliest convenience.",
    ];
    return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n\n"))}`;
  })();

  function handleSendEmail() {
    startTransition(async () => {
      const result = await sendProposalByEmail(proposalId);
      if (result.error) {
        setEmailError(result.error);
        setEmailStatus("error");
      } else {
        setEmailStatus("sent");
      }
    });
  }

  const pillBtn =
    "inline-flex items-center gap-1.5 rounded-md border border-[#2a2a2a] bg-[#141414] px-3 py-[6px] text-sm font-medium text-[#e5e5e5] transition-colors hover:bg-[#1f1f1f] cursor-pointer select-none whitespace-nowrap";
  const greenBtn =
    "inline-flex items-center gap-1.5 rounded-md border border-[#25D366]/30 bg-[#141414] px-3 py-[6px] text-sm font-medium text-[#25D366] transition-colors hover:bg-[#25D366]/10 cursor-pointer select-none whitespace-nowrap";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Accept Proposal button */}
      {canAccept && (
        <Dialog onOpenChange={() => setAcceptStatus("idle")}>
          <DialogTrigger className="inline-flex items-center gap-1.5 rounded-md border border-emerald-600/40 bg-emerald-600/10 px-3 py-[6px] text-sm font-medium text-emerald-500 transition-colors hover:bg-emerald-600/20 cursor-pointer select-none whitespace-nowrap">
            <CheckCircle2 className="h-4 w-4" />
            Accept
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Mark Proposal as Accepted</DialogTitle>
            </DialogHeader>
            {acceptStatus === "done" ? (
              <p className="text-sm text-emerald-600">Proposal has been marked as accepted.</p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  This marks the proposal as accepted by the client. The status will update to <strong>Accepted</strong>.
                </p>
                {acceptStatus === "error" && (
                  <p className="text-sm text-destructive">Failed to accept proposal. Please try again.</p>
                )}
                <div className="flex justify-end gap-2">
                  <DialogClose><Button variant="outline" size="sm">Cancel</Button></DialogClose>
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    disabled={pending}
                    onClick={() => startTransition(async () => {
                      const result = await markProposalAccepted(proposalId);
                      setAcceptStatus(result.error ? "error" : "done");
                    })}
                  >
                    {pending ? "Accepting…" : "Yes, Accept"}
                  </Button>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      )}

      {whatsappUrl && (
        <button className={greenBtn} onClick={() => window.open(whatsappUrl, "_blank")}>
          <MessageCircle className="h-4 w-4" />
          WhatsApp
        </button>
      )}

      {/* Email — always visible; shows error inside dialog if no email */}
      <Dialog onOpenChange={() => { setEmailStatus("idle"); setEmailError(""); }}>
        <DialogTrigger className={pillBtn}>
          <Mail className="h-4 w-4" />
          Email
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Proposal by Email</DialogTitle>
          </DialogHeader>
          {!clientEmail ? (
            <p className="text-sm text-muted-foreground">
              This client has no email address on file.{" "}
              <a href={`/clients`} className="underline text-foreground">Edit the client</a> to add one.
            </p>
          ) : emailStatus === "sent" ? (
            <p className="text-sm text-emerald-600">
              Proposal sent successfully to <strong>{clientEmail}</strong>.
            </p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                The proposal PDF and an <strong>Accept Proposal</strong> button will be sent to <strong>{clientEmail}</strong>.
              </p>
              {emailStatus === "error" && (
                <p className="text-sm text-destructive">{emailError}</p>
              )}
              <div className="flex justify-end gap-2">
                <DialogClose>
                  <Button variant="outline" size="sm">Cancel</Button>
                </DialogClose>
                <Button size="sm" onClick={handleSendEmail} disabled={pending}>
                  {pending ? "Sending…" : "Send Email"}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <a
        href={`/api/proposals/${proposalId}/pdf`}
        target="_blank"
        rel="noopener noreferrer"
        className={pillBtn}
      >
        <Eye className="h-4 w-4" />
        View PDF
      </a>

      <a
        href={`/api/proposals/${proposalId}/pdf?download=1`}
        download
        className={pillBtn}
      >
        <Download className="h-4 w-4" />
        Download
      </a>

      {canEdit && (
        <Link href={`/proposals/${proposalId}/edit`} className={pillBtn}>
          <Pencil className="h-4 w-4" />
          Edit
        </Link>
      )}

      <button
        className={pillBtn}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setDupError("");
            const result = await duplicateProposal(proposalId);
            if (result.error) {
              setDupError(result.error);
            } else if (result.id) {
              router.push(`/proposals/${result.id}`);
            }
          })
        }
      >
        <Copy className="h-4 w-4" />
        {pending ? "Duplicating…" : "Duplicate"}
      </button>
      {dupError && (
        <span className="text-xs text-destructive">{dupError}</span>
      )}
    </div>
  );
}

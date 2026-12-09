"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Download, Pencil, Mail, MessageCircle, Link2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import { sendProposalByEmail } from "@/app/actions/proposals";

interface ProposalHeaderActionsProps {
  proposalId: string;
  canEdit: boolean;
  clientEmail?: string | null;
  clientPhone?: string | null;
  projectTitle?: string;
  proposalNumber?: string | null;
  companyName?: string;
  approvalToken?: string | null;
}

export function ProposalHeaderActions({
  proposalId,
  canEdit,
  clientEmail,
  clientPhone,
  projectTitle = "Proposal",
  proposalNumber,
  companyName = "",
  approvalToken,
}: ProposalHeaderActionsProps) {
  const [pending, startTransition] = useTransition();
  const [emailStatus, setEmailStatus] = useState<"idle" | "sent" | "error">("idle");
  const [emailError, setEmailError] = useState("");
  const [copied, setCopied] = useState(false);

  function copyApprovalLink() {
    if (!approvalToken) return;
    const url = `${window.location.origin}/approve/${approvalToken}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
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
    <div className="flex items-center gap-2">
      {/* Copy approval link — always visible */}
      <button
        className={pillBtn}
        onClick={copyApprovalLink}
        title={approvalToken ? "Copy client approval link" : "Approval link not available"}
        disabled={!approvalToken}
      >
        {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Link2 className="h-4 w-4" />}
        {copied ? "Copied!" : "Copy Link"}
      </button>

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
        download
        className={pillBtn}
      >
        <Download className="h-4 w-4" />
        PDF
      </a>

      {canEdit && (
        <Link href={`/proposals/${proposalId}/edit`} className={pillBtn}>
          <Pencil className="h-4 w-4" />
          Edit
        </Link>
      )}
    </div>
  );
}

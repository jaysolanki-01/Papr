"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Download, Pencil, Mail, MessageCircle } from "lucide-react";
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
}

export function ProposalHeaderActions({
  proposalId,
  canEdit,
  clientEmail,
  clientPhone,
  projectTitle = "Proposal",
  proposalNumber,
  companyName = "",
}: ProposalHeaderActionsProps) {
  const [pending, startTransition] = useTransition();
  const [emailStatus, setEmailStatus] = useState<"idle" | "sent" | "error">("idle");
  const [emailError, setEmailError] = useState("");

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

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <Button
        variant="outline"
        size="sm"
        render={<a href={`/api/proposals/${proposalId}/pdf`} download />}
      >
        <Download className="mr-1 h-4 w-4" />
        PDF
      </Button>

      {canEdit && (
        <Button
          variant="outline"
          size="sm"
          render={<Link href={`/proposals/${proposalId}/edit`} />}
        >
          <Pencil className="mr-1 h-4 w-4" />
          Edit
        </Button>
      )}

      {clientEmail && (
        <Dialog onOpenChange={() => { setEmailStatus("idle"); setEmailError(""); }}>
          <DialogTrigger render={<Button variant="outline" size="sm" />}>
            <Mail className="mr-1 h-4 w-4" />
            Email
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Send Proposal by Email</DialogTitle>
            </DialogHeader>
            {emailStatus === "sent" ? (
              <p className="text-sm text-emerald-600">
                Proposal sent successfully to <strong>{clientEmail}</strong>.
              </p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  The proposal PDF will be sent to <strong>{clientEmail}</strong>.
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
      )}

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
    </div>
  );
}

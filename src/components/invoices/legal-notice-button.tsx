"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Scale, Download, Eye, AlertTriangle, Mail, MessageCircle, CheckCircle, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { markLegalNoticeSent, sendLegalNoticeByEmail } from "@/app/actions/legal-notice";
import { formatCurrency } from "@/lib/calculations/money";

interface LegalNoticeButtonProps {
  invoiceId: string;
  invoiceNumber: string | null;
  clientName: string;
  outstandingPaise: number;
  dueDate: string | null;
  noticeSentAt: string | null;
  noticePeriodDays: number;
  clientEmail: string | null;
  clientPhone: string | null;
  accessToken: string | null;
  companyName: string;
}

export function LegalNoticeButton({
  invoiceId,
  invoiceNumber,
  clientName,
  outstandingPaise,
  dueDate,
  noticeSentAt,
  noticePeriodDays,
  clientEmail,
  clientPhone,
  accessToken,
  companyName,
}: LegalNoticeButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [emailState, setEmailState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [emailError, setEmailError] = useState("");
  const [markPending, startMarkTransition] = useTransition();

  const today = new Date().toISOString().slice(0, 10);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://app.paprnow.in";
  const pdfUrl = accessToken
    ? `/api/invoices/${invoiceId}/legal-notice?date=${today}&token=${accessToken}`
    : `/api/invoices/${invoiceId}/legal-notice?date=${today}`;
  const pdfPublicUrl = accessToken
    ? `${appUrl}/api/invoices/${invoiceId}/legal-notice?date=${today}&token=${accessToken}`
    : null;

  const outstanding = formatCurrency(outstandingPaise);
  const respondByDate = new Date();
  respondByDate.setDate(respondByDate.getDate() + noticePeriodDays);
  const respondBy = respondByDate.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

  function handleWhatsApp() {
    const phone = clientPhone?.replace(/\D/g, "") ?? "";
    const pdfLine = pdfPublicUrl ? `\n\n📄 View Legal Notice: ${pdfPublicUrl}` : "";
    const text =
      `⚖️ LEGAL NOTICE — ${invoiceNumber}\n\n` +
      `Dear ${clientName},\n\n` +
      `This is a formal legal notice from ${companyName} for an outstanding payment of *${outstanding}* against Invoice No. ${invoiceNumber}.\n\n` +
      `Despite prior reminders, this amount remains unpaid. You are requested to pay the outstanding amount within *${noticePeriodDays} days*, on or before *${respondBy}*.\n\n` +
      `Failure to pay within the stipulated period will result in legal proceedings for recovery.` +
      pdfLine;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  function handleEmail() {
    setEmailState("sending");
    setEmailError("");
    // Use a plain transition (not useTransition) to allow state updates mid-action
    sendLegalNoticeByEmail(invoiceId).then((result) => {
      if (result.success) {
        setEmailState("sent");
        router.refresh();
      } else {
        setEmailState("error");
        setEmailError(result.error ?? "Unknown error");
      }
    });
  }

  function handleMarkSent() {
    startMarkTransition(async () => {
      const result = await markLegalNoticeSent(invoiceId);
      if (result.success) {
        setOpen(false);
        router.refresh();
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant={noticeSentAt ? "outline" : "destructive"}
            size="sm"
            className={noticeSentAt ? "border-orange-300 text-orange-700 hover:bg-orange-50 dark:border-orange-700 dark:text-orange-400 dark:hover:bg-orange-950" : ""}
          />
        }
      >
        <Scale className="mr-1.5 h-4 w-4" />
        {noticeSentAt ? "Notice Sent" : "Legal Notice"}
      </DialogTrigger>

      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-destructive" />
            Legal Notice
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {noticeSentAt && (
            <div className="rounded-md border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800 dark:border-orange-800 dark:bg-orange-950 dark:text-orange-200">
              Previously sent on{" "}
              <strong>{new Date(noticeSentAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</strong>.
            </div>
          )}

          {/* Summary */}
          <div className="rounded-md border bg-muted/40 p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Invoice</span>
              <span className="font-medium">{invoiceNumber ?? "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Client</span>
              <span className="font-medium">{clientName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Outstanding</span>
              <span className="font-semibold text-destructive">{outstanding}</span>
            </div>
            {dueDate && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Due Date</span>
                <span className="font-medium">{new Date(dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Respond By</span>
              <span className="font-semibold">{respondBy}</span>
            </div>
          </div>

          {/* PDF actions */}
          <div className="flex gap-2">
            <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="flex-1">
              <Button variant="outline" size="sm" className="w-full">
                <Eye className="mr-1.5 h-4 w-4" />
                Preview
              </Button>
            </a>
            <a href={`${pdfUrl}&download=1`} download className="flex-1">
              <Button variant="outline" size="sm" className="w-full">
                <Download className="mr-1.5 h-4 w-4" />
                Download
              </Button>
            </a>
          </div>

          {/* Send via WA / Email */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Send Notice</p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 gap-1.5 border-green-800/50 text-green-600 hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-950/40 disabled:opacity-40"
                onClick={handleWhatsApp}
                disabled={!clientPhone}
                title={!clientPhone ? "Client has no phone number on file" : `Send to ${clientPhone}`}
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
                {!clientPhone && <span className="text-xs opacity-60">(no phone)</span>}
              </Button>

              <Button
                variant="outline"
                size="sm"
                className="flex-1 gap-1.5 disabled:opacity-40"
                onClick={handleEmail}
                disabled={!clientEmail || emailState === "sending" || emailState === "sent"}
                title={!clientEmail ? "Client has no email on file" : `Send to ${clientEmail}`}
              >
                {emailState === "sending" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : emailState === "sent" ? (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                ) : (
                  <Mail className="h-4 w-4" />
                )}
                {emailState === "sent" ? "Sent!" : "Email"}
                {!clientEmail && <span className="text-xs opacity-60">(no email)</span>}
              </Button>
            </div>

            {emailState === "error" && (
              <div className="flex items-center gap-1.5 rounded-md bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {emailError}
              </div>
            )}

            {emailState === "sent" && (
              <p className="text-xs text-green-600 dark:text-green-400">Email sent with PDF attached. Notice marked as sent.</p>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-md border border-yellow-200 bg-yellow-50 px-3 py-2.5 text-xs text-yellow-800 dark:border-yellow-800 dark:bg-yellow-950 dark:text-yellow-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>Demand document only — not legal advice. Consult a qualified advocate before filing any suit.</span>
          </div>

          {/* Manual mark as sent */}
          <div className="flex items-center justify-between pt-1 border-t">
            <p className="text-xs text-muted-foreground">Sent it yourself (post / print)?</p>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs"
              onClick={handleMarkSent}
              disabled={markPending}
            >
              {markPending ? "Recording…" : "Mark as Sent"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

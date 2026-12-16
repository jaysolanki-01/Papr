"use client";

import { useState, useTransition } from "react";
import { Mail, MessageCircle, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendInvoiceByEmail } from "@/app/actions/invoices";
import type { InvoiceSendData } from "@/app/actions/invoices";
import { buildInvoiceWhatsAppText } from "@/lib/email/invoice-template";

interface InvoiceSendButtonsProps {
  invoiceId: string;
  sendData: InvoiceSendData;
}

export function InvoiceSendButtons({ invoiceId, sendData }: InvoiceSendButtonsProps) {
  const [emailState, setEmailState] = useState<"idle" | "sent" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleWhatsApp() {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://papr.sarvopaya.com";
    const pdfUrl = sendData.accessToken
      ? `${appUrl}/api/invoices/${invoiceId}/pdf?token=${sendData.accessToken}`
      : `${appUrl}/api/invoices/${invoiceId}/pdf`;

    const text = buildInvoiceWhatsAppText({
      invoiceNumber: sendData.invoiceNumber,
      clientName: sendData.clientName,
      companyName: sendData.companyName,
      grandTotal: sendData.grandTotal,
      outstanding: sendData.outstanding,
      dueDate: sendData.dueDate,
      upiId: sendData.upiId,
      pdfUrl,
    });

    const phone = sendData.clientPhone?.replace(/\D/g, "") ?? "";
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function handleEmail() {
    setEmailState("idle");
    setErrorMsg(null);
    startTransition(async () => {
      const result = await sendInvoiceByEmail(invoiceId);
      if (result.success) {
        setEmailState("sent");
      } else {
        setEmailState("error");
        setErrorMsg(result.error ?? "Unknown error");
      }
    });
  }

  const hasEmail = !!sendData.clientEmail;
  const hasPhone = !!sendData.clientPhone;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* WhatsApp */}
      <Button
        variant="outline"
        size="sm"
        onClick={handleWhatsApp}
        disabled={!hasPhone}
        title={!hasPhone ? "Client has no phone number on file" : `Send to ${sendData.clientPhone}`}
        className="gap-1.5 border-green-800/50 text-green-400 hover:bg-green-950/40 hover:text-green-300 disabled:opacity-40"
      >
        <MessageCircle className="h-4 w-4" />
        WhatsApp
        {!hasPhone && <span className="text-xs opacity-60">(no phone)</span>}
      </Button>

      {/* Email */}
      <Button
        variant="outline"
        size="sm"
        onClick={handleEmail}
        disabled={!hasEmail || isPending || emailState === "sent"}
        title={
          !hasEmail
            ? "Client has no email address on file"
            : `Send to ${sendData.clientEmail}`
        }
        className="gap-1.5"
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : emailState === "sent" ? (
          <CheckCircle className="h-4 w-4 text-green-400" />
        ) : (
          <Mail className="h-4 w-4" />
        )}
        {emailState === "sent" ? "Email Sent" : "Email"}
        {!hasEmail && <span className="text-xs opacity-60">(no email)</span>}
      </Button>

      {emailState === "error" && (
        <div className="flex items-center gap-1.5 rounded-md bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {errorMsg}
        </div>
      )}
    </div>
  );
}

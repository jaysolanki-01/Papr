"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Scale, Download, Eye, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import { markLegalNoticeSent } from "@/app/actions/legal-notice";
import { formatCurrency } from "@/lib/calculations/money";

interface LegalNoticeButtonProps {
  invoiceId: string;
  invoiceNumber: string | null;
  clientName: string;
  outstandingPaise: number;
  dueDate: string | null;
  noticeSentAt: string | null;
  noticePeriodDays: number;
}

export function LegalNoticeButton({
  invoiceId,
  invoiceNumber,
  clientName,
  outstandingPaise,
  dueDate,
  noticeSentAt,
  noticePeriodDays,
}: LegalNoticeButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const today = new Date().toISOString().slice(0, 10);
  const pdfUrl = `/api/invoices/${invoiceId}/legal-notice?date=${today}`;

  function handleMarkSent() {
    startTransition(async () => {
      const result = await markLegalNoticeSent(invoiceId);
      if (result.error) {
        setError(result.error);
      } else {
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
              A legal notice was previously recorded on{" "}
              <strong>{new Date(noticeSentAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</strong>.
            </div>
          )}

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
              <span className="font-semibold text-destructive">{formatCurrency(outstandingPaise)}</span>
            </div>
            {dueDate && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Due Date</span>
                <span className="font-medium">{new Date(dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Notice Period</span>
              <span className="font-medium">{noticePeriodDays} days to respond</span>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-md border border-yellow-200 bg-yellow-50 px-3 py-2.5 text-xs text-yellow-800 dark:border-yellow-800 dark:bg-yellow-950 dark:text-yellow-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              This is a demand document, not legal advice. Consult a qualified advocate before filing any suit.
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1"
              >
                <Button variant="outline" size="sm" className="w-full">
                  <Eye className="mr-1.5 h-4 w-4" />
                  Preview PDF
                </Button>
              </a>
              <a
                href={`${pdfUrl}&download=1`}
                download
                className="flex-1"
              >
                <Button variant="outline" size="sm" className="w-full">
                  <Download className="mr-1.5 h-4 w-4" />
                  Download PDF
                </Button>
              </a>
            </div>

            {error && <p className="text-xs text-destructive">{error}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <DialogClose>
                <Button variant="ghost" size="sm">Cancel</Button>
              </DialogClose>
              <Button
                size="sm"
                variant="destructive"
                onClick={handleMarkSent}
                disabled={pending}
              >
                {pending ? "Recording…" : "Mark as Sent"}
              </Button>
            </div>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            "Mark as Sent" records that a notice was issued today — it does not send anything automatically.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

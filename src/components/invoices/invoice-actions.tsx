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
import { issueInvoice, cancelInvoice } from "@/app/actions/invoices";
import type { InvoiceStatus } from "@/types";

interface InvoiceActionsProps {
  invoiceId: string;
  status: InvoiceStatus;
  canIssue: boolean;
  canCancel: boolean;
  hasPaidAmount: boolean;
}

export function InvoiceActions({
  invoiceId,
  status,
  canIssue,
  canCancel,
  hasPaidAmount,
}: InvoiceActionsProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [cancelReason, setCancelReason] = useState("");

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
      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex flex-wrap gap-2">
        {status === "draft" && canIssue && (
          <Button
            size="sm"
            onClick={() => handleAction(() => issueInvoice(invoiceId))}
            disabled={pending}
          >
            Issue Invoice
          </Button>
        )}

        {canCancel &&
          status !== "cancelled" &&
          status !== "paid" &&
          !hasPaidAmount && (
            <Dialog>
              <DialogTrigger
                render={<Button variant="destructive" size="sm" />}
              >
                Cancel Invoice
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Cancel Invoice</DialogTitle>
                </DialogHeader>
                <Textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Reason for cancellation..."
                  rows={3}
                />
                <div className="flex justify-end gap-2">
                  <DialogClose>
                    <Button variant="outline" size="sm">
                      Back
                    </Button>
                  </DialogClose>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() =>
                      handleAction(() =>
                        cancelInvoice(invoiceId, cancelReason)
                      )
                    }
                    disabled={pending}
                  >
                    Cancel Invoice
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
      </div>
    </div>
  );
}

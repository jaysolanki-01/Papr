"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import { restoreInvoice, permanentlyDeleteInvoice } from "@/app/actions/invoices";
import { restoreProposal, permanentlyDeleteProposal } from "@/app/actions/proposals";
import { restoreClient, permanentlyDeleteClient } from "@/app/actions/clients";

interface TrashItemActionsProps {
  id: string;
  type: "invoice" | "proposal" | "client";
  label: string;
}

export function TrashItemActions({ id, type, label }: TrashItemActionsProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function handleRestore() {
    startTransition(async () => {
      const action = type === "invoice" ? restoreInvoice : type === "proposal" ? restoreProposal : restoreClient;
      const result = await action(id);
      if (result?.error) {
        setError(result.error);
      } else {
        setError("");
        router.refresh();
      }
    });
  }

  function handlePermanentDelete() {
    startTransition(async () => {
      const action =
        type === "invoice" ? permanentlyDeleteInvoice : type === "proposal" ? permanentlyDeleteProposal : permanentlyDeleteClient;
      const result = await action(id);
      if (result?.error) {
        setError(result.error);
      } else {
        setError("");
        router.refresh();
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      {error && <p className="text-xs text-destructive">{error}</p>}
      <Button
        size="sm"
        variant="outline"
        onClick={handleRestore}
        disabled={pending}
      >
        Restore
      </Button>
      <Dialog>
        <DialogTrigger
          render={
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
            />
          }
        >
          Delete Forever
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Permanently Delete</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This will permanently delete <strong>{label}</strong>. This action cannot be undone.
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
              onClick={handlePermanentDelete}
              disabled={pending}
            >
              Delete Forever
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

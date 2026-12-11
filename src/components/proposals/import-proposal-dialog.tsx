"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { importProposal } from "@/app/actions/proposals";
import type { Client } from "@/types";

const STATUSES = [
  { value: "accepted",  label: "Accepted" },
  { value: "sent",      label: "Sent" },
  { value: "approved",  label: "Approved" },
  { value: "rejected",  label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
  { value: "expired",   label: "Expired" },
  { value: "draft",     label: "Draft" },
];

interface ImportProposalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: Client[];
}

export function ImportProposalDialog({
  open,
  onOpenChange,
  clients,
}: ImportProposalDialogProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const [clientMode, setClientMode] = useState<"existing" | "new">("existing");
  const [clientId, setClientId] = useState("");
  const [clientName, setClientName] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [proposalDate, setProposalDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [totalRupees, setTotalRupees] = useState("");
  const [status, setStatus] = useState("accepted");
  const [proposalNumber, setProposalNumber] = useState("");
  const [notes, setNotes] = useState("");

  function reset() {
    setError("");
    setClientMode("existing");
    setClientId("");
    setClientName("");
    setProjectTitle("");
    setProposalDate(new Date().toISOString().split("T")[0]);
    setTotalRupees("");
    setStatus("accepted");
    setProposalNumber("");
    setNotes("");
  }

  function handleClose() {
    reset();
    onOpenChange(false);
  }

  function handleSubmit() {
    setError("");
    if (!projectTitle.trim()) { setError("Project title is required."); return; }
    if (clientMode === "existing" && !clientId) { setError("Select a client."); return; }
    if (clientMode === "new" && !clientName.trim()) { setError("Enter a client name."); return; }

    startTransition(async () => {
      const result = await importProposal({
        client_id: clientMode === "existing" ? clientId : null,
        client_name: clientMode === "new" ? clientName : "",
        project_title: projectTitle,
        proposal_date: proposalDate,
        total_rupees: parseFloat(totalRupees) || 0,
        status,
        proposal_number: proposalNumber,
        notes,
      });
      if (result.error) {
        setError(result.error);
      } else {
        handleClose();
        router.refresh();
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Import Existing Proposal</DialogTitle>
          <DialogDescription>
            Record a proposal created before using this app. The number series will be updated automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {/* Client */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Client</Label>
              <button
                type="button"
                onClick={() => { setClientMode(m => m === "existing" ? "new" : "existing"); setClientId(""); setClientName(""); }}
                className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
              >
                {clientMode === "existing" ? "+ New client" : "Select existing"}
              </button>
            </div>
            {clientMode === "existing" ? (
              <select
                value={clientId}
                onChange={e => setClientId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
              >
                <option value="">Select a client…</option>
                {clients.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.company_name ? `${c.company_name} (${c.client_name})` : c.client_name}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                placeholder="Client / company name"
                value={clientName}
                onChange={e => setClientName(e.target.value)}
              />
            )}
          </div>

          {/* Project title */}
          <div className="space-y-1.5">
            <Label htmlFor="imp-title">Project Title *</Label>
            <Input
              id="imp-title"
              placeholder="e.g. Website Redesign"
              value={projectTitle}
              onChange={e => setProjectTitle(e.target.value)}
            />
          </div>

          {/* Date + Status */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="imp-date">Proposal Date *</Label>
              <Input
                id="imp-date"
                type="date"
                value={proposalDate}
                onChange={e => setProposalDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="imp-status">Status</Label>
              <select
                id="imp-status"
                value={status}
                onChange={e => setStatus(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
              >
                {STATUSES.map(s => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Amount + Number */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="imp-amount">Total Amount (₹)</Label>
              <Input
                id="imp-amount"
                type="number"
                min={0}
                step="0.01"
                placeholder="95000"
                value={totalRupees}
                onChange={e => setTotalRupees(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="imp-number">Proposal Number</Label>
              <Input
                id="imp-number"
                placeholder="SAR/PROP/25-26/047"
                value={proposalNumber}
                onChange={e => setProposalNumber(e.target.value)}
                className="font-mono text-xs"
              />
            </div>
          </div>

          {proposalNumber.match(/\/(\d{2}-\d{2})\/(\d+)$/) && (
            <p className="text-xs text-muted-foreground bg-muted/40 rounded-md px-3 py-2">
              Series <span className="font-mono font-medium text-foreground">
                {proposalNumber.match(/\/(\d{2}-\d{2})\/(\d+)$/)![1]}
              </span> will be updated — next proposal will be{" "}
              <span className="font-semibold font-mono text-foreground">
                #{String(parseInt(proposalNumber.match(/\/(\d{2}-\d{2})\/(\d+)$/)![2]) + 1).padStart(3, "0")}
              </span>
            </p>
          )}

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="imp-notes">Notes <span className="text-muted-foreground font-normal">(optional)</span></Label>
            <Input
              id="imp-notes"
              placeholder="e.g. Imported from manual records"
              value={notes}
              onChange={e => setNotes(e.target.value)}
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={pending}>
            {pending ? "Importing…" : "Import Proposal"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

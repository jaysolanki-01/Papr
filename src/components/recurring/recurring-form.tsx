"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { createRecurringInvoice, type RecurringItem } from "@/app/actions/recurring";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface Client { id: string; client_name: string; company_name: string | null }

function emptyItem(): RecurringItem {
  return { description: "", hsn_sac: "", quantity: 1, unit: "pcs", rate: 0, tax_percent: 18, is_heading: false };
}

export function RecurringForm({ clients }: { clients: Client[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<RecurringItem[]>([emptyItem()]);

  const updateItem = (idx: number, field: keyof RecurringItem, value: string | number | boolean) => {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, [field]: value } : it));
  };

  const removeItem = (idx: number) => setItems(prev => prev.filter((_, i) => i !== idx));

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await createRecurringInvoice({
        title: fd.get("title") as string,
        client_id: fd.get("client_id") as string,
        frequency: fd.get("frequency") as "weekly" | "monthly" | "quarterly" | "yearly",
        start_date: fd.get("start_date") as string,
        end_date: (fd.get("end_date") as string) || undefined,
        due_days: parseInt(fd.get("due_days") as string) || 15,
        is_gst_invoice: fd.get("is_gst_invoice") === "1",
        is_interstate: fd.get("is_interstate") === "1",
        payment_terms: (fd.get("payment_terms") as string) || undefined,
        notes: (fd.get("notes") as string) || undefined,
        items,
      });

      if (result.error) {
        setError(result.error);
      } else {
        router.push("/recurring");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">

      {/* Basic info */}
      <div className="rounded-xl border p-5 space-y-4">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Details</h2>

        <div className="space-y-1.5">
          <Label htmlFor="title">Title *</Label>
          <Input id="title" name="title" placeholder="e.g. Monthly Retainer — Acme Corp" required />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="client_id">Client *</Label>
            <select
              id="client_id" name="client_id" required
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">Select client…</option>
              {clients.map(c => (
                <option key={c.id} value={c.id}>
                  {c.client_name}{c.company_name ? ` (${c.company_name})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="frequency">Frequency *</Label>
            <select
              id="frequency" name="frequency" required
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="monthly">Monthly</option>
              <option value="weekly">Weekly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="start_date">Start Date *</Label>
            <Input id="start_date" name="start_date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="end_date">End Date (optional)</Label>
            <Input id="end_date" name="end_date" type="date" />
            <p className="text-xs text-muted-foreground">Leave blank to run indefinitely.</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="due_days">Payment Due (days after invoice)</Label>
            <Input id="due_days" name="due_days" type="number" defaultValue={15} min={0} max={90} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payment_terms">Payment Terms</Label>
            <Input id="payment_terms" name="payment_terms" placeholder="e.g. Net 15" />
          </div>
        </div>

        {/* GST toggles */}
        <div className="flex gap-6 pt-1">
          {[
            { name: "is_gst_invoice", label: "GST Invoice" },
            { name: "is_interstate", label: "Interstate (IGST)" },
          ].map(({ name, label }) => (
            <label key={name} className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="hidden" name={name} value="0" />
              <input type="checkbox" name={name} value="1" className="rounded" />
              {label}
            </label>
          ))}
        </div>
      </div>

      {/* Line items */}
      <div className="rounded-xl border p-5 space-y-4">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Line Items</h2>

        <div className="space-y-3">
          {items.map((item, idx) => (
            <div key={idx} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_80px_80px_80px_80px_32px]">
              <Input
                placeholder="Description *"
                value={item.description}
                onChange={e => updateItem(idx, "description", e.target.value)}
                required
              />
              <Input
                placeholder="Qty"
                type="number"
                min={0}
                step="0.01"
                value={item.quantity}
                onChange={e => updateItem(idx, "quantity", parseFloat(e.target.value) || 0)}
              />
              <Input
                placeholder="Rate ₹"
                type="number"
                min={0}
                step="0.01"
                value={item.rate}
                onChange={e => updateItem(idx, "rate", parseFloat(e.target.value) || 0)}
              />
              <Input
                placeholder="Tax %"
                type="number"
                min={0}
                max={28}
                value={item.tax_percent}
                onChange={e => updateItem(idx, "tax_percent", parseFloat(e.target.value) || 0)}
              />
              <Input
                placeholder="Unit"
                value={item.unit}
                onChange={e => updateItem(idx, "unit", e.target.value)}
              />
              <button
                type="button"
                onClick={() => removeItem(idx)}
                disabled={items.length === 1}
                className="flex items-center justify-center rounded p-1 text-muted-foreground hover:text-destructive disabled:opacity-30 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setItems(prev => [...prev, emptyItem()])}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <Plus className="h-4 w-4" /> Add Line Item
        </button>
      </div>

      {/* Notes */}
      <div className="rounded-xl border p-5 space-y-2">
        <Label htmlFor="notes">Notes</Label>
        <textarea
          id="notes" name="notes" rows={3}
          placeholder="Appears on every generated invoice…"
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
        />
      </div>

      {error && (
        <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2">{error}</p>
      )}

      <div className="flex gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Creating…" : "Create Recurring Invoice"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

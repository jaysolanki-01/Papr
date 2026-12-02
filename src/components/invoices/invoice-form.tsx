"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  createInvoice,
  updateInvoice,
  type InvoiceLineItemInput,
} from "@/app/actions/invoices";
import {
  formatCurrency,
  rupeesToPaise,
  calculatePercentage,
  calculateTax,
} from "@/lib/calculations/money";
import { BILLING_UNITS, COMMON_TAX_RATES, INDIAN_STATES } from "@/lib/utils/constants";
import type { Client, Invoice, InvoiceItem, InvoiceType } from "@/types";

interface InvoiceFormProps {
  clients: Client[];
  invoice?: Invoice;
  existingItems?: InvoiceItem[];
  proposalId?: string;
  proposalClientId?: string;
}

function emptyItem(): InvoiceLineItemInput {
  return {
    description: "",
    hsn_sac: "",
    quantity: 1,
    unit: "project",
    rate: 0,
    discount_percent: 0,
    tax_percent: 18,
  };
}

function itemFromExisting(item: InvoiceItem): InvoiceLineItemInput {
  return {
    description: item.description,
    hsn_sac: item.hsn_sac || "",
    quantity: item.quantity,
    unit: item.unit,
    rate: item.rate_paise / 100,
    discount_percent: item.discount_percent,
    tax_percent:
      item.igst_percent > 0
        ? item.igst_percent
        : item.cgst_percent + item.sgst_percent,
  };
}

export function InvoiceForm({
  clients,
  invoice,
  existingItems,
  proposalId,
  proposalClientId,
}: InvoiceFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const [clientId, setClientId] = useState(
    invoice?.client_id ?? proposalClientId ?? ""
  );
  const [invoiceDate, setInvoiceDate] = useState(
    invoice?.invoice_date?.slice(0, 10) ??
      new Date().toISOString().slice(0, 10)
  );
  const [dueDate, setDueDate] = useState(invoice?.due_date?.slice(0, 10) ?? "");
  const [invoiceType, setInvoiceType] = useState(
    invoice?.invoice_type ?? "standard"
  );
  const [isGstInvoice, setIsGstInvoice] = useState(
    invoice?.is_gst_invoice ?? false
  );
  const [isInterstate, setIsInterstate] = useState(
    invoice?.is_interstate ?? false
  );
  const [placeOfSupply, setPlaceOfSupply] = useState(
    invoice?.place_of_supply ?? ""
  );
  const [discountAmount, setDiscountAmount] = useState(
    invoice ? String(invoice.discount_amount_paise / 100) : "0"
  );
  const [paymentTerms, setPaymentTerms] = useState(
    invoice?.payment_terms ?? ""
  );
  const [notes, setNotes] = useState(invoice?.notes ?? "");
  const [items, setItems] = useState<InvoiceLineItemInput[]>(
    existingItems && existingItems.length > 0
      ? existingItems.map(itemFromExisting)
      : [emptyItem()]
  );

  function updateItem(
    index: number,
    field: keyof InvoiceLineItemInput,
    value: string | number
  ) {
    setItems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function calcItemTotal(item: InvoiceLineItemInput) {
    const ratePaise = rupeesToPaise(item.rate);
    const grossPaise = Math.round(item.quantity * ratePaise);
    const discountPaise = calculatePercentage(grossPaise, item.discount_percent);
    const taxablePaise = grossPaise - discountPaise;
    const { totalTaxPaise } = calculateTax(
      taxablePaise,
      item.tax_percent,
      isInterstate
    );
    return taxablePaise + totalTaxPaise;
  }

  const subtotalPaise = items.reduce((sum, item) => {
    const ratePaise = rupeesToPaise(item.rate);
    const grossPaise = Math.round(item.quantity * ratePaise);
    const discountPaise = calculatePercentage(grossPaise, item.discount_percent);
    return sum + (grossPaise - discountPaise);
  }, 0);

  const totalTaxPaise = items.reduce((sum, item) => {
    const ratePaise = rupeesToPaise(item.rate);
    const grossPaise = Math.round(item.quantity * ratePaise);
    const discountPaise = calculatePercentage(grossPaise, item.discount_percent);
    const taxablePaise = grossPaise - discountPaise;
    const { totalTaxPaise: t } = calculateTax(
      taxablePaise,
      item.tax_percent,
      isInterstate
    );
    return sum + t;
  }, 0);

  const discountPaise = rupeesToPaise(Number(discountAmount) || 0);
  const grandTotalPaise = subtotalPaise - discountPaise + totalTaxPaise;

  function handleSubmit() {
    if (!clientId) {
      setError("Please select a client.");
      return;
    }
    if (items.length === 0 || items.every((i) => !i.description.trim())) {
      setError("Add at least one line item with a description.");
      return;
    }

    const payload = {
      client_id: clientId,
      invoice_date: invoiceDate,
      due_date: dueDate || null,
      invoice_type: invoiceType,
      proposal_id: proposalId || null,
      is_gst_invoice: isGstInvoice,
      is_interstate: isInterstate,
      place_of_supply: placeOfSupply || null,
      discount_amount: Number(discountAmount) || 0,
      payment_terms: paymentTerms || null,
      notes: notes || null,
      items: items.filter((i) => i.description.trim()),
    };

    startTransition(async () => {
      const result = invoice
        ? await updateInvoice(invoice.id, JSON.stringify(payload))
        : await createInvoice(JSON.stringify(payload));

      if (result.error) {
        setError(result.error);
      } else if ("id" in result && result.id) {
        router.push(`/invoices/${result.id}`);
      } else {
        router.push(`/invoices/${invoice!.id}`);
      }
    });
  }

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-destructive">{error}</p>}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invoice Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="client_id">Client *</Label>
              <select
                id="client_id"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                disabled={!!invoice}
                className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50 dark:bg-input/30"
              >
                <option value="">Select client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.client_name}
                    {c.company_name ? ` (${c.company_name})` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invoice_type">Invoice Type</Label>
              <select
                id="invoice_type"
                value={invoiceType}
                onChange={(e) => setInvoiceType(e.target.value as InvoiceType)}
                className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
              >
                <option value="standard">Standard</option>
                <option value="advance">Advance</option>
                <option value="partial">Partial</option>
                <option value="final">Final</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="invoice_date">Invoice Date *</Label>
              <Input
                id="invoice_date"
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="due_date">Due Date</Label>
              <Input
                id="due_date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isGstInvoice}
                  onChange={(e) => setIsGstInvoice(e.target.checked)}
                  className="h-4 w-4 rounded border-input"
                />
                GST Invoice
              </label>
              {isGstInvoice && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={isInterstate}
                    onChange={(e) => setIsInterstate(e.target.checked)}
                    className="h-4 w-4 rounded border-input"
                  />
                  Interstate (IGST)
                </label>
              )}
            </div>
            {isGstInvoice && (
              <div className="max-w-xs space-y-1.5">
                <Label htmlFor="place_of_supply">Place of Supply</Label>
                <select
                  id="place_of_supply"
                  value={placeOfSupply}
                  onChange={(e) => setPlaceOfSupply(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
                >
                  <option value="">Select state...</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s.code} value={`${s.code}-${s.name}`}>
                      {s.code} - {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Line Items</CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setItems((prev) => [...prev, emptyItem()])}
          >
            <Plus className="mr-1 h-4 w-4" />
            Add Item
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {items.map((item, idx) => (
            <div
              key={idx}
              className="space-y-3 rounded-md border border-border p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Item {idx + 1}
                </p>
                {items.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-destructive"
                    onClick={() => removeItem(idx)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Description *</Label>
                  <Input
                    value={item.description}
                    onChange={(e) =>
                      updateItem(idx, "description", e.target.value)
                    }
                    placeholder="Service or product description"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>HSN/SAC</Label>
                  <Input
                    value={item.hsn_sac}
                    onChange={(e) =>
                      updateItem(idx, "hsn_sac", e.target.value)
                    }
                    placeholder="998314"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Unit</Label>
                  <select
                    value={item.unit}
                    onChange={(e) => updateItem(idx, "unit", e.target.value)}
                    className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
                  >
                    {BILLING_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Quantity</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.quantity}
                    onChange={(e) =>
                      updateItem(idx, "quantity", Number(e.target.value))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Rate (INR)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.rate}
                    onChange={(e) =>
                      updateItem(idx, "rate", Number(e.target.value))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Discount %</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={item.discount_percent}
                    onChange={(e) =>
                      updateItem(
                        idx,
                        "discount_percent",
                        Number(e.target.value)
                      )
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tax %</Label>
                  <select
                    value={item.tax_percent}
                    onChange={(e) =>
                      updateItem(idx, "tax_percent", Number(e.target.value))
                    }
                    className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
                  >
                    {COMMON_TAX_RATES.map((r) => (
                      <option key={r} value={r}>
                        {r}%
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="text-right text-sm font-medium">
                Item Total: {formatCurrency(calcItemTotal(item))}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Additional Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="max-w-xs space-y-1.5">
            <Label htmlFor="discount_amount">Discount (INR)</Label>
            <Input
              id="discount_amount"
              type="number"
              min="0"
              step="0.01"
              value={discountAmount}
              onChange={(e) => setDiscountAmount(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="payment_terms">Payment Terms</Label>
            <Textarea
              id="payment_terms"
              value={paymentTerms}
              onChange={(e) => setPaymentTerms(e.target.value)}
              rows={2}
              placeholder="e.g. Net 30 days"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Additional notes for the client"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="space-y-1 text-right text-sm">
            <p className="text-muted-foreground">
              Subtotal: {formatCurrency(subtotalPaise)}
            </p>
            {discountPaise > 0 && (
              <p className="text-muted-foreground">
                Discount: -{formatCurrency(discountPaise)}
              </p>
            )}
            <p className="text-muted-foreground">
              Tax: {formatCurrency(totalTaxPaise)}
            </p>
            <p className="text-lg font-semibold">
              Grand Total: {formatCurrency(grandTotalPaise)}
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button
          variant="outline"
          render={
            <Link href={invoice ? `/invoices/${invoice.id}` : "/invoices"} />
          }
        >
          Cancel
        </Button>
        <Button onClick={handleSubmit} disabled={pending}>
          {pending
            ? "Saving..."
            : invoice
              ? "Update Invoice"
              : "Create Invoice"}
        </Button>
      </div>
    </div>
  );
}

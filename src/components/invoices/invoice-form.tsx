"use client";

import { placeOfSupplyCode, formatPlaceOfSupply } from "@/lib/gst";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import Link from "next/link";
import { Plus, Trash2, ChevronRight } from "lucide-react";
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
  companyStateCode?: string | null;
}

function emptyItem(): InvoiceLineItemInput {
  return {
    local_id: crypto.randomUUID(),
    description: "",
    hsn_sac: "",
    quantity: 1,
    unit: "project",
    rate: 0,
    discount_percent: 0,
    tax_percent: 18,
    is_heading: false,
    parent_local_id: null,
  };
}

function itemFromExisting(item: InvoiceItem, er: number = 1): InvoiceLineItemInput {
  return {
    local_id: item.id,
    description: item.description,
    hsn_sac: item.hsn_sac || "",
    quantity: item.quantity,
    unit: item.unit,
    rate: er !== 1 ? item.rate_paise / (er * 100) : item.rate_paise / 100,
    discount_percent: item.discount_percent,
    tax_percent:
      item.igst_percent > 0
        ? item.igst_percent
        : item.cgst_percent + item.sgst_percent,
    is_heading: item.is_heading ?? false,
    parent_local_id: item.parent_item_id ?? null,
  };
}

export function InvoiceForm({
  clients,
  invoice,
  existingItems,
  proposalId,
  proposalClientId,
  companyStateCode,
}: InvoiceFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  useUnsavedChanges(isDirty);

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
  const [currency, setCurrency] = useState<string>(invoice?.currency ?? "INR");
  const [exchangeRate, setExchangeRate] = useState<string>(
    invoice ? String(invoice.exchange_rate ?? 1) : "1"
  );
  const [isGstInvoice, setIsGstInvoice] = useState(
    invoice?.is_gst_invoice ?? false
  );
  const [placeOfSupply, setPlaceOfSupply] = useState(
    invoice?.place_of_supply ?? ""
  );

  // Tax type follows the place of supply, which defaults to the client's state (matches server logic)
  const selectedClient = clients.find((c) => c.id === clientId) ?? null;
  const effectivePlaceCode = placeOfSupplyCode(placeOfSupply) ?? selectedClient?.state_code ?? null;
  const isInterstate = isGstInvoice && !!companyStateCode && !!effectivePlaceCode
    ? effectivePlaceCode !== companyStateCode
    : (invoice?.is_interstate ?? false);
  const [discountAmount, setDiscountAmount] = useState(
    invoice ? String(invoice.discount_amount_paise / 100) : "0"
  );
  const [paymentTerms, setPaymentTerms] = useState(
    invoice?.payment_terms ?? ""
  );
  const [notes, setNotes] = useState(invoice?.notes ?? "");
  const [items, setItems] = useState<InvoiceLineItemInput[]>(() => {
    if (existingItems && existingItems.length > 0) {
      const er = Number(invoice?.exchange_rate ?? 1) || 1;
      return existingItems.map((it) => itemFromExisting(it, er));
    }
    return [emptyItem()];
  });

  function updateItem(
    localId: string,
    field: keyof InvoiceLineItemInput,
    value: string | number | boolean | null
  ) {
    setItems((prev) =>
      prev.map((item) =>
        item.local_id === localId ? { ...item, [field]: value } : item
      )
    );
  }

  function removeItem(localId: string) {
    setItems((prev) => {
      const item = prev.find((i) => i.local_id === localId);
      if (!item) return prev;

      let updated = prev.filter((i) => i.local_id !== localId);

      if (item.parent_local_id) {
        // If we just removed a sub-item, check if parent now has no children
        const parentStillHasChildren = updated.some(
          (i) => i.parent_local_id === item.parent_local_id
        );
        if (!parentStillHasChildren) {
          // Revert parent back to a normal item
          updated = updated.map((i) =>
            i.local_id === item.parent_local_id
              ? { ...i, is_heading: false }
              : i
          );
        }
      } else if (item.is_heading) {
        // Deleting a heading also removes all its children
        updated = updated.filter(
          (i) => i.parent_local_id !== localId
        );
      }

      return updated;
    });
  }

  function addSubItem(parentLocalId: string) {
    setItems((prev) => {
      const updated = prev.map((item) =>
        item.local_id === parentLocalId
          ? { ...item, is_heading: true, rate: 0, discount_percent: 0 }
          : item
      );

      // Insert after the last sub-item of this parent (or right after parent)
      const parentIdx = updated.findIndex((i) => i.local_id === parentLocalId);
      let insertIdx = parentIdx + 1;
      while (
        insertIdx < updated.length &&
        updated[insertIdx].parent_local_id === parentLocalId
      ) {
        insertIdx++;
      }

      const newSub: InvoiceLineItemInput = {
        local_id: crypto.randomUUID(),
        description: "",
        hsn_sac: "",
        quantity: 1,
        unit: "project",
        rate: 0,
        discount_percent: 0,
        tax_percent: 18,
        is_heading: false,
        parent_local_id: parentLocalId,
      };

      const result = [...updated];
      result.splice(insertIdx, 0, newSub);
      return result;
    });
  }

  function addItemAfter(afterLocalId: string) {
    setItems((prev) => {
      const afterIdx = prev.findIndex((i) => i.local_id === afterLocalId);
      let insertIdx = afterIdx + 1;
      // skip any sub-items belonging to this item
      while (insertIdx < prev.length && prev[insertIdx].parent_local_id === afterLocalId) {
        insertIdx++;
      }
      const result = [...prev];
      result.splice(insertIdx, 0, emptyItem());
      return result;
    });
  }

  function calcItemRatePaise(rate: number): number {
    const er = parseFloat(exchangeRate) || 1;
    return currency !== "INR" && er !== 1
      ? Math.round(rate * er * 100)
      : rupeesToPaise(rate);
  }

  function calcItemTotal(item: InvoiceLineItemInput) {
    if (item.is_heading) return 0;
    const ratePaise = calcItemRatePaise(item.rate);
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
    if (item.is_heading) return sum;
    const ratePaise = calcItemRatePaise(item.rate);
    const grossPaise = Math.round(item.quantity * ratePaise);
    const discountPaise = calculatePercentage(grossPaise, item.discount_percent);
    return sum + (grossPaise - discountPaise);
  }, 0);

  const totalTaxPaise = items.reduce((sum, item) => {
    if (item.is_heading) return sum;
    const ratePaise = calcItemRatePaise(item.rate);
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

  function fmtAmt(paise: number): string {
    if (currency === "INR") return formatCurrency(paise);
    const er = parseFloat(exchangeRate) || 1;
    const foreign = paise / (er * 100);
    return `${currency} ${foreign.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function handleSubmit() {
    if (!clientId) {
      setError("Please select a client.");
      return;
    }
    const nonHeadingItems = items.filter((i) => !i.is_heading);
    if (nonHeadingItems.length === 0 || nonHeadingItems.every((i) => !i.description.trim())) {
      setError("Add at least one line item with a description.");
      return;
    }
    if (grandTotalPaise <= 0) {
      setError("Invoice total cannot be ₹0. Add a quantity and rate to at least one line item.");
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
      currency,
      exchange_rate: currency !== "INR" ? parseFloat(exchangeRate) || 1 : 1,
      items: items.filter(
        (i) => i.is_heading || i.description.trim()
      ),
    };

    startTransition(async () => {
      const result = invoice
        ? await updateInvoice(invoice.id, JSON.stringify(payload))
        : await createInvoice(JSON.stringify(payload));

      if (result.error) {
        setError(result.error);
      } else if ("id" in result && result.id) {
        setIsDirty(false);
        router.push(`/invoices/${result.id}`);
      } else {
        setIsDirty(false);
        router.push(`/invoices/${invoice!.id}`);
      }
    });
  }

  // Count top-level items to decide delete availability
  const topLevelCount = items.filter((i) => !i.parent_local_id).length;

  function handleCancel() {
    if (isDirty && !window.confirm("You have unsaved changes. Leave without saving?")) return;
    router.push(invoice ? `/invoices/${invoice.id}` : "/invoices");
  }

  return (
    <div className="space-y-6" onChange={() => !isDirty && setIsDirty(true)}>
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
                onChange={(e) => {
                  const next = clients.find((c) => c.id === e.target.value);
                  // The place of supply starts as the client's state (you can still change it below)
                  const prev = clients.find((c) => c.id === clientId);
                  if (!placeOfSupply || placeOfSupplyCode(placeOfSupply) === (prev?.state_code ?? null)) {
                    setPlaceOfSupply(formatPlaceOfSupply(next?.state_code) ?? "");
                  }
                  setClientId(e.target.value);
                }}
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="currency">Currency</Label>
              <select
                id="currency"
                value={currency}
                onChange={(e) => {
                  setCurrency(e.target.value);
                  if (e.target.value !== "INR") {
                    setIsGstInvoice(false);
                    setPlaceOfSupply("");
                    setExchangeRate("1");
                  }
                }}
                className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
              >
                <option value="INR">INR — Indian Rupee</option>
                <option value="USD">USD — US Dollar</option>
                <option value="EUR">EUR — Euro</option>
                <option value="GBP">GBP — British Pound</option>
                <option value="AED">AED — UAE Dirham</option>
                <option value="SGD">SGD — Singapore Dollar</option>
                <option value="AUD">AUD — Australian Dollar</option>
                <option value="CAD">CAD — Canadian Dollar</option>
              </select>
            </div>
            {currency !== "INR" && (
              <div className="space-y-1.5">
                <Label htmlFor="exchange_rate">Exchange Rate (1 {currency} = ? INR)</Label>
                <Input
                  id="exchange_rate"
                  type="number"
                  min="0.0001"
                  step="0.01"
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(e.target.value)}
                  placeholder="e.g. 84.50"
                />
              </div>
            )}
          </div>
          {currency !== "INR" && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Export invoice — GST is zero-rated. Enter amounts in {currency}.
            </p>
          )}

          {currency === "INR" && (
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isGstInvoice}
                onChange={(e) => {
                  setIsGstInvoice(e.target.checked);
                  if (!e.target.checked) setPlaceOfSupply("");
                }}
                className="h-4 w-4 rounded border-input"
              />
              GST Invoice
            </label>
            {isGstInvoice && (
              <div className="space-y-3 rounded-md border border-border bg-muted/30 p-3">
                {/* Show client state warning */}
                {clientId && !selectedClient?.state_code && (
                  <p className="text-xs text-destructive font-medium">
                    This client has no state on record. Please edit the client and add their state before issuing a GST invoice.
                  </p>
                )}
                {/* Show derived tax type */}
                {selectedClient?.state_code && (
                  <p className="text-xs text-muted-foreground">
                    Tax type:{" "}
                    <span className="font-medium text-foreground">
                      {isInterstate ? "IGST (interstate)" : "CGST + SGST (intrastate)"}
                    </span>
                    {" "}— based on place of supply ({effectivePlaceCode ?? "not set"}){companyStateCode ? ` vs your state (${companyStateCode})` : ""}
                  </p>
                )}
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
              </div>
            )}
          </div>
          )}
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
        <CardContent className="space-y-3">
          {items.map((item) => {
            const isSubItem = !!item.parent_local_id;
            const itemChildren = items.filter(
              (i) => i.parent_local_id === item.local_id
            );
            const canDelete = isSubItem
              ? true
              : item.is_heading
              ? true
              : topLevelCount > 1;

            return (
              <div key={item.local_id}>
              <div
                className={
                  isSubItem
                    ? "ml-6 space-y-3 rounded-md border border-dashed border-border bg-muted/30 p-3"
                    : item.is_heading
                    ? "space-y-2 rounded-md border-2 border-border bg-muted/20 p-3"
                    : "space-y-3 rounded-md border border-border p-3"
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                    {isSubItem && (
                      <ChevronRight className="h-3 w-3 shrink-0" />
                    )}
                    {isSubItem
                      ? "Sub-service"
                      : item.is_heading
                      ? "Service (heading)"
                      : "Service"}
                  </p>
                  <div className="flex items-center gap-1">
                    {!isSubItem && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                        onClick={() => addSubItem(item.local_id)}
                      >
                        <Plus className="mr-1 h-3 w-3" />
                        Sub-service
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-destructive"
                        onClick={() => removeItem(item.local_id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 grid-cols-2">
                  <div
                    className={
                      item.is_heading
                        ? "space-y-1.5"
                        : "space-y-1.5 col-span-2"
                    }
                  >
                    <Label>
                      {item.is_heading ? "Service Name *" : "Description *"}
                    </Label>
                    {item.is_heading ? (
                      <Input
                        value={item.description}
                        onChange={(e) =>
                          updateItem(item.local_id, "description", e.target.value)
                        }
                        placeholder="e.g. Digital Marketing Services"
                        className="font-medium"
                      />
                    ) : (
                      <Textarea
                        value={item.description}
                        onChange={(e) =>
                          updateItem(item.local_id, "description", e.target.value)
                        }
                        placeholder="Service or product description"
                        rows={2}
                      />
                    )}
                  </div>

                  {item.is_heading && (
                    <div className="flex items-end">
                      <p className="text-xs text-muted-foreground">
                        Sub-services below will carry pricing
                      </p>
                    </div>
                  )}

                  {!item.is_heading && (
                    <>
                      <div className="space-y-1.5">
                        <Label>HSN/SAC</Label>
                        <Input
                          value={item.hsn_sac}
                          onChange={(e) =>
                            updateItem(item.local_id, "hsn_sac", e.target.value)
                          }
                          placeholder="998314"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Unit</Label>
                        <select
                          value={item.unit}
                          onChange={(e) =>
                            updateItem(item.local_id, "unit", e.target.value)
                          }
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
                            updateItem(
                              item.local_id,
                              "quantity",
                              Number(e.target.value)
                            )
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Rate ({currency})</Label>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.rate}
                          onChange={(e) =>
                            updateItem(
                              item.local_id,
                              "rate",
                              Number(e.target.value)
                            )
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
                              item.local_id,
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
                            updateItem(
                              item.local_id,
                              "tax_percent",
                              Number(e.target.value)
                            )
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

                      <p className="text-right text-sm font-medium col-span-2">
                        Item Total: {fmtAmt(calcItemTotal(item))}
                      </p>
                    </>
                  )}
                </div>

                {item.is_heading && itemChildren.length === 0 && (
                  <p className="text-xs text-muted-foreground italic">
                    Click &quot;Sub-service&quot; above to add priced sub-services under this heading
                  </p>
                )}
              </div>

              {!isSubItem && (
                <div className="flex justify-center py-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-3 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => addItemAfter(item.local_id)}
                  >
                    <Plus className="mr-1 h-3 w-3" />
                    Add Item
                  </Button>
                </div>
              )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Additional Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="max-w-xs space-y-1.5">
            <Label htmlFor="discount_amount">Discount ({currency})</Label>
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
              Subtotal: {fmtAmt(subtotalPaise)}
            </p>
            {discountPaise > 0 && (
              <p className="text-muted-foreground">
                Discount: -{fmtAmt(discountPaise)}
              </p>
            )}
            {currency === "INR" && (
              <p className="text-muted-foreground">
                Tax: {fmtAmt(totalTaxPaise)}
              </p>
            )}
            <p className="text-lg font-semibold">
              Grand Total: {fmtAmt(grandTotalPaise)}
            </p>
            {currency !== "INR" && (
              <p className="text-xs text-muted-foreground">
                ≈ {formatCurrency(grandTotalPaise)} (at 1 {currency} = ₹{parseFloat(exchangeRate) || 1})
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={handleCancel}>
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

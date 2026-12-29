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
  createProposal,
  updateProposal,
  type LineItemInput,
} from "@/app/actions/proposals";
import { formatCurrency, rupeesToPaise, calculatePercentage } from "@/lib/calculations/money";
import { BILLING_UNITS, COMMON_TAX_RATES } from "@/lib/utils/constants";
import type { Client, Service, Proposal, ProposalItem } from "@/types";
import {
  saveProposalTemplate,
  saveDefaultProposalTerms,
  type ProposalTemplate,
} from "@/app/actions/proposal-templates";

interface ProposalFormProps {
  clients: Client[];
  services: Service[];
  proposal?: Proposal;
  existingItems?: ProposalItem[];
  /** Saved templates to start from (new proposals only). */
  templates?: ProposalTemplate[];
  /** Saved default terms, used to pre-fill a new proposal. */
  defaults?: { payment_terms: string; terms_and_conditions: string };
  canSaveDefaults?: boolean;
}

/** A long, optional section that starts folded unless it already has content. */
function Optional({ title, hint, filled, children }: { title: string; hint?: string; filled: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(filled);
  return (
    <details
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="group rounded-md border sm:col-span-2"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-medium">
        <span>{title} <span className="font-normal text-muted-foreground">(optional){hint ? `: ${hint}` : ""}</span></span>
        <span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="grid gap-4 border-t px-4 py-4 sm:grid-cols-2">{children}</div>
    </details>
  );
}

function CharCount({ value, max }: { value: string; max: number }) {
  return (
    <p className="text-xs text-right text-muted-foreground mt-1">
      {value.length}/{max}
    </p>
  );
}

function emptyItem(): LineItemInput {
  return {
    service_id: null,
    service_name: "",
    description: "",
    quantity: 1,
    unit: "project",
    rate: 0,
    discount_percent: 0,
    tax_percent: 18,
    is_optional: false,
    phase: "",
    hsn_sac: "",
  };
}

function itemFromExisting(item: ProposalItem): LineItemInput {
  return {
    service_id: item.service_id,
    service_name: item.service_name,
    description: item.description ?? "",
    quantity: item.quantity,
    unit: item.unit,
    rate: item.rate_paise / 100,
    discount_percent: item.discount_percent,
    tax_percent: item.tax_percent,
    is_optional: item.is_optional,
    phase: item.phase ?? "",
    hsn_sac: item.hsn_sac ?? "",
  };
}

function calcItemTotal(item: LineItemInput) {
  const ratePaise = rupeesToPaise(item.rate);
  const grossPaise = Math.round(item.quantity * ratePaise);
  const discountPaise = calculatePercentage(grossPaise, item.discount_percent);
  const taxablePaise = grossPaise - discountPaise;
  const taxPaise = calculatePercentage(taxablePaise, item.tax_percent);
  return taxablePaise + taxPaise;
}

export function ProposalForm({
  clients,
  services,
  proposal,
  existingItems,
  templates = [],
  defaults,
  canSaveDefaults = false,
}: ProposalFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const [clientId, setClientId] = useState(proposal?.client_id ?? "");
  const [projectTitle, setProjectTitle] = useState(
    proposal?.project_title ?? ""
  );
  const [projectDescription, setProjectDescription] = useState(
    proposal?.project_description ?? ""
  );
  const [proposalDate, setProposalDate] = useState(
    proposal?.proposal_date ?? new Date().toISOString().split("T")[0]
  );
  const [expiryDate, setExpiryDate] = useState(
    proposal?.expiry_date ?? ""
  );
  const [proposedSolution, setProposedSolution] = useState(
    proposal?.proposed_solution ?? ""
  );
  const [scopeOfWork, setScopeOfWork] = useState(
    proposal?.scope_of_work ?? ""
  );
  const [deliverables, setDeliverables] = useState(
    proposal?.deliverables ?? ""
  );
  const [timeline, setTimeline] = useState(proposal?.timeline ?? "");
  const [pricingScopeInfo, setPricingScopeInfo] = useState(
    proposal?.pricing_scope_info ?? ""
  );
  const [paymentTerms, setPaymentTerms] = useState(
    proposal?.payment_terms ?? defaults?.payment_terms ?? ""
  );
  const [assumptions, setAssumptions] = useState(
    proposal?.assumptions ?? ""
  );
  const [proposedSchedule, setProposedSchedule] = useState(
    proposal?.proposed_schedule ?? ""
  );
  const [conclusion, setConclusion] = useState(
    proposal?.conclusion ?? ""
  );
  const [termsAndConditions, setTermsAndConditions] = useState(
    proposal?.terms_and_conditions ?? defaults?.terms_and_conditions ?? ""
  );
  const [additionalNotes, setAdditionalNotes] = useState(
    proposal?.additional_notes ?? ""
  );
  const [discountType, setDiscountType] = useState(
    proposal?.discount_type ?? ""
  );
  const [discountValue, setDiscountValue] = useState(
    proposal?.discount_value ?? 0
  );

  const [items, setItems] = useState<LineItemInput[]>(
    existingItems?.length
      ? existingItems.map(itemFromExisting)
      : [emptyItem()]
  );

  function handleServiceSelect(idx: number, serviceId: string) {
    const service = services.find((s) => s.id === serviceId);
    if (!service) return;
    setItems((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              service_id: service.id,
              service_name: service.name,
              unit: service.billing_unit,
              rate: service.default_rate_paise
                ? service.default_rate_paise / 100
                : 0,
              tax_percent: service.default_tax_percent ?? 18,
              hsn_sac: service.hsn_sac ?? "",
            }
          : item
      )
    );
  }

  function updateItem(idx: number, field: keyof LineItemInput, value: unknown) {
    setItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  }

  function removeItem(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  const nonOptionalItems = items.filter((it) => !it.is_optional);
  let subtotalPaise = 0;
  let taxTotalPaise = 0;
  for (const item of nonOptionalItems) {
    const ratePaise = rupeesToPaise(item.rate);
    const grossPaise = Math.round(item.quantity * ratePaise);
    const discountPaise = calculatePercentage(grossPaise, item.discount_percent);
    const taxablePaise = grossPaise - discountPaise;
    const taxPaise = calculatePercentage(taxablePaise, item.tax_percent);
    subtotalPaise += taxablePaise;
    taxTotalPaise += taxPaise;
  }
  let discountAmountPaise = 0;
  if (discountType === "percentage") {
    discountAmountPaise = calculatePercentage(subtotalPaise, discountValue);
  } else if (discountType === "fixed") {
    discountAmountPaise = rupeesToPaise(discountValue);
  }
  const grandTotalPaise = subtotalPaise - discountAmountPaise + taxTotalPaise;

  const [notice, setNotice] = useState("");
  const [templateId, setTemplateId] = useState("");

  function applyTemplate(id: string) {
    setTemplateId(id);
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    const c = t.content as Record<string, unknown>;
    const str = (k: string) => (typeof c[k] === "string" ? (c[k] as string) : "");
    setProjectTitle(str("project_title") || projectTitle);
    setProjectDescription(str("project_description"));
    setProposedSolution(str("proposed_solution"));
    setScopeOfWork(str("scope_of_work"));
    setDeliverables(str("deliverables"));
    setTimeline(str("timeline"));
    setPricingScopeInfo(str("pricing_scope_info"));
    setPaymentTerms(str("payment_terms") || paymentTerms);
    setAssumptions(str("assumptions"));
    setProposedSchedule(str("proposed_schedule"));
    setConclusion(str("conclusion"));
    setTermsAndConditions(str("terms_and_conditions") || termsAndConditions);
    setAdditionalNotes(str("additional_notes"));
    setDiscountType(str("discount_type"));
    setDiscountValue(typeof c.discount_value === "number" ? c.discount_value : 0);
    if (Array.isArray(c.items) && c.items.length) setItems(c.items as LineItemInput[]);
    setNotice(`Template “${t.name}” applied. Choose the client and review everything before saving.`);
  }

  function currentPayload() {
    return JSON.stringify({
      project_title: projectTitle, project_description: projectDescription, proposed_solution: proposedSolution,
      scope_of_work: scopeOfWork, deliverables, timeline, pricing_scope_info: pricingScopeInfo, payment_terms: paymentTerms,
      assumptions, proposed_schedule: proposedSchedule, conclusion, terms_and_conditions: termsAndConditions,
      additional_notes: additionalNotes, discount_type: discountType, discount_value: discountValue, items,
    });
  }

  function handleSaveTemplate() {
    const name = window.prompt("Template name");
    if (!name?.trim()) return;
    startTransition(async () => {
      const r = await saveProposalTemplate(name, currentPayload());
      if (r.error) setError(r.error);
      else { setError(""); setNotice(`Template “${name.trim()}” saved. You can pick it when creating a new proposal.`); }
    });
  }

  function handleSaveDefaults() {
    startTransition(async () => {
      const r = await saveDefaultProposalTerms({ payment_terms: paymentTerms, terms_and_conditions: termsAndConditions });
      if (r.error) setError(r.error);
      else { setError(""); setNotice("Saved as your default payment terms and terms & conditions for new proposals."); }
    });
  }

  function handleSubmit() {
    if (!clientId) {
      setError("Please select a client.");
      return;
    }
    if (!projectTitle.trim()) {
      setError("Project title is required.");
      return;
    }
    if (items.length === 0) {
      setError("At least one line item is required.");
      return;
    }
    for (const item of items) {
      if (!item.service_name.trim()) {
        setError("Every line item needs a service name.");
        return;
      }
    }
    if (nonOptionalItems.length === 0) {
      setError("At least one line item must be required (not optional).");
      return;
    }
    if (grandTotalPaise <= 0) {
      setError("The proposal total cannot be ₹0. Add a rate to at least one line item.");
      return;
    }
    if (!proposedSolution.trim()) {
      setError("Proposed Solution is required.");
      return;
    }
    if (!pricingScopeInfo.trim()) {
      setError("Pricing & Scope Information is required.");
      return;
    }
    if (!paymentTerms.trim()) {
      setError("Payment Terms is required.");
      return;
    }
    if (!assumptions.trim()) {
      setError("Assumptions is required.");
      return;
    }
    if (!proposedSchedule.trim()) {
      setError("Proposed Schedule is required.");
      return;
    }
    if (!conclusion.trim()) {
      setError("Conclusion is required.");
      return;
    }
    if (!termsAndConditions.trim()) {
      setError("Terms & Conditions is required.");
      return;
    }

    setError("");

    const payload = JSON.stringify({
      client_id: clientId,
      project_title: projectTitle,
      project_description: projectDescription,
      proposal_date: proposalDate,
      expiry_date: expiryDate,
      proposed_solution: proposedSolution,
      scope_of_work: scopeOfWork,
      deliverables,
      timeline,
      pricing_scope_info: pricingScopeInfo,
      payment_terms: paymentTerms,
      assumptions,
      proposed_schedule: proposedSchedule,
      conclusion,
      terms_and_conditions: termsAndConditions,
      additional_notes: additionalNotes,
      discount_type: discountType,
      discount_value: discountValue,
      items,
    });

    startTransition(async () => {
      if (proposal) {
        const result = await updateProposal(proposal.id, payload);
        if (result?.error) setError(result.error);
      } else {
        const result = await createProposal(payload);
        if (result.error) {
          setError(result.error);
        } else if (result.id) {
          router.push(`/proposals/${result.id}`);
        }
      }
    });
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}
      {notice && !error && (
        <div role="status" className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm">{notice}</div>
      )}
      {!proposal && templates.length > 0 && (
        <Card>
          <CardContent className="flex flex-col gap-2 pt-6 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1 space-y-2">
              <Label htmlFor="template_id">Start from a template</Label>
              <select
                id="template_id"
                value={templateId}
                onChange={(e) => applyTemplate(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm"
              >
                <option value="">Blank proposal</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Proposal Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="client_id">
              Client <span className="text-destructive">*</span>
            </Label>
            <select
              id="client_id"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
            >
              <option value="">Select client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.client_name}
                  {c.company_name ? ` (${c.company_name})` : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="project_title">
              Project Title <span className="text-destructive">*</span>
            </Label>
            <Input
              id="project_title"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="e.g. Website Redesign"
              maxLength={150}
            />
            <CharCount value={projectTitle} max={150} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="proposal_date">Proposal Date</Label>
            <Input
              id="proposal_date"
              type="date"
              value={proposalDate}
              onChange={(e) => setProposalDate(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="expiry_date">Valid Until</Label>
            <Input
              id="expiry_date"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
            />
          </div>
          <Optional title="Project description" filled={!!projectDescription.trim()}>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="project_description">Project Description</Label>
            <Textarea
              id="project_description"
              value={projectDescription}
              onChange={(e) => setProjectDescription(e.target.value)}
              rows={2}
              placeholder="Brief overview of the project"
              maxLength={500}
            />
            <CharCount value={projectDescription} max={500} />
          </div>
          </Optional>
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
              className="rounded-md border border-border p-3 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Item {idx + 1}
                  {item.is_optional && " (Optional)"}
                </span>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={item.is_optional}
                      onChange={(e) =>
                        updateItem(idx, "is_optional", e.target.checked)
                      }
                      className="rounded"
                    />
                    Optional
                  </label>
                  {items.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                      onClick={() => removeItem(idx)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
              <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Service</Label>
                  <select
                    value={item.service_id ?? ""}
                    onChange={(e) => {
                      if (e.target.value) {
                        handleServiceSelect(idx, e.target.value);
                      }
                    }}
                    className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
                  >
                    <option value="">Custom service</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Service Name *</Label>
                  <Input
                    value={item.service_name}
                    onChange={(e) =>
                      updateItem(idx, "service_name", e.target.value)
                    }
                    placeholder="Service name"
                    className="h-8"
                  />
                </div>
              </div>
              <div className="grid gap-3 grid-cols-2 sm:grid-cols-5">
                <div className="space-y-1">
                  <Label className="text-xs">Qty</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.quantity}
                    onChange={(e) =>
                      updateItem(idx, "quantity", parseFloat(e.target.value) || 0)
                    }
                    className="h-8"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Unit</Label>
                  <select
                    value={item.unit}
                    onChange={(e) => updateItem(idx, "unit", e.target.value)}
                    className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
                  >
                    {BILLING_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Rate (INR)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.rate}
                    onChange={(e) =>
                      updateItem(idx, "rate", parseFloat(e.target.value) || 0)
                    }
                    className="h-8"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Disc %</Label>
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
                        parseFloat(e.target.value) || 0
                      )
                    }
                    className="h-8"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Tax %</Label>
                  <select
                    value={String(item.tax_percent)}
                    onChange={(e) =>
                      updateItem(
                        idx,
                        "tax_percent",
                        parseFloat(e.target.value) || 0
                      )
                    }
                    className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
                  >
                    {COMMON_TAX_RATES.map((r) => (
                      <option key={r} value={String(r)}>
                        {r}%
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <div className="space-y-1">
                  <Label className="text-xs">Description</Label>
                  <Textarea
                    value={item.description}
                    onChange={(e) =>
                      updateItem(idx, "description", e.target.value)
                    }
                    placeholder="Optional description (each line prints as a separate line in the PDF)"
                    className="min-h-[60px] resize-y text-sm"
                    rows={2}
                    maxLength={500}
                  />
                  <CharCount value={item.description} max={500} />
                </div>
                <div className="flex justify-end">
                  <div className="text-right">
                    <span className="text-xs text-muted-foreground">Total</span>
                    <p className="text-sm font-medium">
                      {formatCurrency(calcItemTotal(item))}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Discount & Totals</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>Discount Type</Label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
                className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
              >
                <option value="">No discount</option>
                <option value="percentage">Percentage</option>
                <option value="fixed">Fixed amount</option>
              </select>
            </div>
            {discountType && (
              <div className="space-y-2">
                <Label>
                  {discountType === "percentage"
                    ? "Discount %"
                    : "Discount (INR)"}
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountValue}
                  onChange={(e) =>
                    setDiscountValue(parseFloat(e.target.value) || 0)
                  }
                />
              </div>
            )}
          </div>
          <div className="mt-4 space-y-1 text-right">
            <p className="text-sm text-muted-foreground">
              Subtotal: {formatCurrency(subtotalPaise)}
            </p>
            {discountAmountPaise > 0 && (
              <p className="text-sm text-muted-foreground">
                Discount: -{formatCurrency(discountAmountPaise)}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              Tax: {formatCurrency(taxTotalPaise)}
            </p>
            <p className="text-lg font-semibold">
              Total: {formatCurrency(grandTotalPaise)}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Proposal Content</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label>
              Proposed Solution <span className="text-destructive">*</span>
            </Label>
            <Textarea
              value={proposedSolution}
              onChange={(e) => setProposedSolution(e.target.value)}
              rows={4}
              placeholder="Describe the solution you are proposing for the client's needs"
              maxLength={3000}
            />
            <CharCount value={proposedSolution} max={3000} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>
              Assumptions <span className="text-destructive">*</span>
            </Label>
            <Textarea
              value={assumptions}
              onChange={(e) => setAssumptions(e.target.value)}
              rows={3}
              placeholder="List the assumptions this proposal is based on"
              maxLength={2000}
            />
            <CharCount value={assumptions} max={2000} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>
              Proposed Schedule <span className="text-destructive">*</span>
            </Label>
            <Textarea
              value={proposedSchedule}
              onChange={(e) => setProposedSchedule(e.target.value)}
              rows={3}
              placeholder="Outline the project schedule and key milestones"
              maxLength={1500}
            />
            <CharCount value={proposedSchedule} max={1500} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>
              Conclusion <span className="text-destructive">*</span>
            </Label>
            <Textarea
              value={conclusion}
              onChange={(e) => setConclusion(e.target.value)}
              rows={3}
              placeholder="Summarise the proposal and next steps"
              maxLength={1500}
            />
            <CharCount value={conclusion} max={1500} />
          </div>
          <Optional title="Scope, deliverables and timeline" filled={!!(scopeOfWork.trim() || deliverables.trim() || timeline.trim())}>
          <div className="space-y-2">
            <Label>Scope of Work</Label>
            <Textarea
              value={scopeOfWork}
              onChange={(e) => setScopeOfWork(e.target.value)}
              rows={3}
              placeholder="Detailed scope description"
              maxLength={2000}
            />
            <CharCount value={scopeOfWork} max={2000} />
          </div>
          <div className="space-y-2">
            <Label>Deliverables</Label>
            <Textarea
              value={deliverables}
              onChange={(e) => setDeliverables(e.target.value)}
              rows={3}
              placeholder="List of deliverables"
              maxLength={2000}
            />
            <CharCount value={deliverables} max={2000} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Timeline</Label>
            <Textarea
              value={timeline}
              onChange={(e) => setTimeline(e.target.value)}
              rows={2}
              placeholder="Project timeline / milestones"
              maxLength={500}
            />
            <CharCount value={timeline} max={500} />
          </div>
          </Optional>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Commercial Terms</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label>
              Pricing & Scope Information <span className="text-destructive">*</span>
            </Label>
            <Textarea
              value={pricingScopeInfo}
              onChange={(e) => setPricingScopeInfo(e.target.value)}
              rows={3}
              placeholder="Explain the pricing structure and what is included in the scope"
              maxLength={1500}
            />
            <CharCount value={pricingScopeInfo} max={1500} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>
              Payment Terms <span className="text-destructive">*</span>
            </Label>
            <Textarea
              value={paymentTerms}
              onChange={(e) => setPaymentTerms(e.target.value)}
              rows={2}
              placeholder="e.g. 50% advance, 50% on delivery"
              maxLength={500}
            />
            <CharCount value={paymentTerms} max={500} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>
              Terms & Conditions <span className="text-destructive">*</span>
            </Label>
            <Textarea
              value={termsAndConditions}
              onChange={(e) => setTermsAndConditions(e.target.value)}
              rows={4}
              placeholder="Standard terms and conditions"
              maxLength={5000}
            />
            <CharCount value={termsAndConditions} max={5000} />
            {canSaveDefaults && (
              <Button type="button" variant="outline" size="sm" onClick={handleSaveDefaults} disabled={pending}>
                Save payment terms and terms &amp; conditions as my defaults
              </Button>
            )}
          </div>
          <Optional title="Additional notes" filled={!!additionalNotes.trim()}>
          <div className="space-y-2 sm:col-span-2">
            <Label>Additional Notes</Label>
            <Textarea
              value={additionalNotes}
              onChange={(e) => setAdditionalNotes(e.target.value)}
              rows={2}
              placeholder="Internal or client-facing notes"
              maxLength={1000}
            />
            <CharCount value={additionalNotes} max={1000} />
          </div>
          </Optional>
        </CardContent>
      </Card>

      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="outline" render={<Link href="/proposals" />}>
          Cancel
        </Button>
        <Button type="button" variant="outline" onClick={handleSaveTemplate} disabled={pending}>
          Save as template
        </Button>
        <Button onClick={handleSubmit} disabled={pending}>
          {pending
            ? proposal
              ? "Saving..."
              : "Creating..."
            : proposal
              ? "Save Changes"
              : "Create Proposal"}
        </Button>
      </div>
    </div>
  );
}

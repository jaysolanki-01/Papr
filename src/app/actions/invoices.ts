"use server";

import { decideSupply } from "@/lib/gst";
import { redirect } from "next/navigation";
import { revalidatePath, cacheTag, cacheLife, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getAuthenticatedProfile,
  requirePermission,
  requireRole,
} from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import {
  rupeesToPaise,
  calculatePercentage,
  calculateTax,
  calculateLineItemTotal,
} from "@/lib/calculations/money";
import type { Invoice, InvoiceItem, UserRole } from "@/types";

export interface InvoiceWithClient extends Omit<Invoice, "client"> {
  client: { client_name: string; company_name: string | null }[] | { client_name: string; company_name: string | null } | null;
}

export interface InvoiceLineItemInput {
  local_id: string;
  description: string;
  hsn_sac: string;
  quantity: number;
  unit: string;
  rate: number;
  discount_percent: number;
  tax_percent: number;
  is_heading: boolean;
  parent_local_id: string | null;
}

function recalculateInvoiceItem(
  item: InvoiceLineItemInput,
  isInterstate: boolean,
  exchangeRate: number = 1
) {
  const ratePaise = exchangeRate !== 1
    ? Math.round(item.rate * exchangeRate * 100)
    : rupeesToPaise(item.rate);
  const { discountPaise, taxablePaise } = calculateLineItemTotal(
    item.quantity,
    ratePaise,
    item.discount_percent
  );
  const { cgstPaise, sgstPaise, igstPaise, totalTaxPaise } = calculateTax(
    taxablePaise,
    item.tax_percent,
    isInterstate
  );
  const totalPaise = taxablePaise + totalTaxPaise;
  const halfRate = item.tax_percent / 2;

  return {
    rate_paise: ratePaise,
    discount_amount_paise: discountPaise,
    taxable_amount_paise: taxablePaise,
    cgst_percent: isInterstate ? 0 : halfRate,
    cgst_amount_paise: cgstPaise,
    sgst_percent: isInterstate ? 0 : halfRate,
    sgst_amount_paise: sgstPaise,
    igst_percent: isInterstate ? item.tax_percent : 0,
    igst_amount_paise: igstPaise,
    total_tax_paise: totalTaxPaise,
    total_paise: totalPaise,
  };
}

function recalculateInvoiceTotals(
  items: InvoiceLineItemInput[],
  isInterstate: boolean,
  discountAmountRupees: number,
  exchangeRate: number = 1
) {
  let subtotalPaise = 0;
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;
  let totalTaxPaise = 0;

  for (const item of items) {
    if (item.is_heading) continue;
    const calc = recalculateInvoiceItem(item, isInterstate, exchangeRate);
    subtotalPaise += calc.taxable_amount_paise;
    cgstPaise += calc.cgst_amount_paise;
    sgstPaise += calc.sgst_amount_paise;
    igstPaise += calc.igst_amount_paise;
    totalTaxPaise += calc.total_tax_paise;
  }

  const discountAmountPaise = rupeesToPaise(discountAmountRupees);
  const taxableAmountPaise = subtotalPaise - discountAmountPaise;
  const grandTotalPaise = taxableAmountPaise + totalTaxPaise;

  return {
    subtotalPaise,
    discountAmountPaise,
    taxableAmountPaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    totalTaxPaise,
    grandTotalPaise,
  };
}

async function fetchInvoicesList(companyId: string): Promise<InvoiceWithClient[]> {
  "use cache";
  cacheTag(`invoices:${companyId}`);
  cacheLife("minutes");
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("invoices")
    .select("*, client:clients(client_name, company_name)")
    .eq("company_id", companyId)
    .eq("is_deleted", false)
    .order("created_at", { ascending: false });
  if (error) throw new Error("Failed to load invoices");
  return (data ?? []) as InvoiceWithClient[];
}

export async function getInvoices(): Promise<InvoiceWithClient[]> {
  const profile = await getAuthenticatedProfile();
  return fetchInvoicesList(profile.company_id);
}

async function fetchOverdueInvoices(companyId: string): Promise<InvoiceWithClient[]> {
  "use cache";
  cacheTag(`invoices:${companyId}`);
  cacheLife("minutes");
  const admin = createAdminClient();
  const { data } = await admin
    .from("invoices")
    .select("*, client:clients(client_name, company_name)")
    .eq("company_id", companyId)
    .eq("status", "overdue")
    .eq("is_deleted", false)
    .order("due_date", { ascending: true });
  return (data ?? []) as InvoiceWithClient[];
}

export async function getOverdueInvoices(): Promise<InvoiceWithClient[]> {
  const profile = await getAuthenticatedProfile();
  return fetchOverdueInvoices(profile.company_id);
}

export async function markOverdueInvoices(): Promise<{ updated: number }> {
  const profile = await getAuthenticatedProfile();
  const admin = createAdminClient();
  const today = new Date().toISOString().split("T")[0];

  const { data, error } = await admin
    .from("invoices")
    .update({ status: "overdue", updated_at: new Date().toISOString() })
    .eq("company_id", profile.company_id)
    .in("status", ["issued", "partially_paid"])
    .lt("due_date", today)
    .select("id");

  if (error) {
    console.error("Failed to mark overdue invoices:", error.message);
    return { updated: 0 };
  }

  const updatedCount = data?.length ?? 0;
  if (updatedCount > 0) {
    updateTag(`invoices:${profile.company_id}`);
  }

  return { updated: updatedCount };
}

async function fetchInvoiceById(
  companyId: string,
  id: string
): Promise<InvoiceWithClient | null> {
  "use cache";
  cacheTag(`invoice:${id}`);
  cacheTag(`invoices:${companyId}`);
  cacheLife("minutes");
  const admin = createAdminClient();
  const { data } = await admin
    .from("invoices")
    .select("*, client:clients(client_name, company_name)")
    .eq("id", id)
    .eq("company_id", companyId)
    .single();
  return (data as InvoiceWithClient) ?? null;
}

async function fetchInvoiceItemsById(id: string): Promise<InvoiceItem[]> {
  "use cache";
  cacheTag(`invoice:${id}`);
  cacheLife("minutes");
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("invoice_items")
    .select("*")
    .eq("invoice_id", id)
    .order("sort_order", { ascending: true });
  if (error) throw new Error("Failed to load invoice items");
  return (data ?? []) as InvoiceItem[];
}

export async function getInvoice(id: string): Promise<InvoiceWithClient> {
  const profile = await getAuthenticatedProfile();
  const data = await fetchInvoiceById(profile.company_id, id);
  if (!data) redirect("/invoices");
  return data;
}

export async function getInvoiceItems(
  invoiceId: string
): Promise<InvoiceItem[]> {
  await getAuthenticatedProfile();
  return fetchInvoiceItemsById(invoiceId);
}

export async function createInvoice(formJson: string): Promise<{
  error?: string;
  id?: string;
}> {
  const profile = await requirePermission("invoices:create");
  const supabase = createAdminClient();

  // Enforce plan limits before creating
  try {
    const { assertPlanLimit } = await import("@/lib/billing/limits");
    await assertPlanLimit(profile.company_id, "invoice");
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Plan limit reached." };
  }
  const payload = JSON.parse(formJson);

  const clientId: string = payload.client_id;
  const items: InvoiceLineItemInput[] = payload.items;
  const isGstInvoice: boolean = payload.is_gst_invoice ?? false;
  const currency: string = (payload.currency as string) ?? "INR";
  const exchangeRate: number = currency !== "INR" ? (Number(payload.exchange_rate) || 1) : 1;
  const effectiveIsGst = currency === "INR" ? isGstInvoice : false;

  if (!clientId || !items || items.length === 0) {
    return { error: "Client and at least one line item are required." };
  }

  const { data: client } = await supabase
    .from("clients")
    .select("client_name, billing_address, city, state, state_code, pincode, gstin")
    .eq("id", clientId)
    .eq("company_id", profile.company_id)
    .single();

  if (!client) {
    return { error: "Client not found." };
  }

  const clientAddress = [
    client.billing_address,
    client.city,
    client.state,
    client.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  // Derive the tax type server-side from the place of supply (defaults to the client's state). Never trust a client-sent flag.
  let isInterstate = false;
  let supplierGstin: string | null = null;
  let placeOfSupply: string | null = payload.place_of_supply || null;
  // Foreign-currency invoices carry no GST, so the supply rules apply to INR GST invoices only
  if (effectiveIsGst) {
    const { data: company } = await supabase
      .from("companies")
      .select("gstin, state_code")
      .eq("id", profile.company_id)
      .single();
    const supply = decideSupply({ supplierStateCode: company?.state_code, clientStateCode: client.state_code, placeOfSupply: payload.place_of_supply });
    if (!supply.ok) return { error: supply.error };
    supplierGstin = company?.gstin ?? null;
    isInterstate = supply.isInterstate;
    placeOfSupply = supply.place;
  }

  const discountAmountRupees = Number(payload.discount_amount) || 0;
  const totals = recalculateInvoiceTotals(
    items,
    isInterstate,
    discountAmountRupees,
    exchangeRate
  );

  const invoiceRow = {
    company_id: profile.company_id,
    client_id: clientId,
    invoice_date: payload.invoice_date || new Date().toISOString().slice(0, 10),
    due_date: payload.due_date || null,
    invoice_type: payload.invoice_type || "standard",
    proposal_id: payload.proposal_id || null,
    is_gst_invoice: effectiveIsGst,
    currency,
    exchange_rate: exchangeRate,
    client_name_snapshot: client.client_name,
    client_address_snapshot: clientAddress || null,
    client_gstin_snapshot: client.gstin || null,
    supplier_gstin: supplierGstin,
    place_of_supply: placeOfSupply,
    is_interstate: isInterstate,
    subtotal_paise: totals.subtotalPaise,
    discount_amount_paise: totals.discountAmountPaise,
    taxable_amount_paise: totals.taxableAmountPaise,
    cgst_amount_paise: totals.cgstPaise,
    sgst_amount_paise: totals.sgstPaise,
    igst_amount_paise: totals.igstPaise,
    total_tax_paise: totals.totalTaxPaise,
    grand_total_paise: totals.grandTotalPaise,
    amount_paid_paise: 0,
    outstanding_paise: totals.grandTotalPaise,
    payment_terms: payload.payment_terms || null,
    notes: payload.notes || null,
    status: "draft",
    created_by: profile.id,
  };

  const { data: invoice, error: invoiceError } = await supabase
    .from("invoices")
    .insert(invoiceRow)
    .select("id")
    .single();

  if (invoiceError || !invoice) {
    return { error: invoiceError?.message ?? "Failed to create invoice." };
  }

  const topLevelItems = items.filter((i) => !i.parent_local_id);
  const subItems = items.filter((i) => !!i.parent_local_id);

  const topLevelRows = topLevelItems.map((item, idx) => {
    const zeroCalc = { rate_paise: 0, discount_amount_paise: 0, taxable_amount_paise: 0, cgst_percent: 0, cgst_amount_paise: 0, sgst_percent: 0, sgst_amount_paise: 0, igst_percent: 0, igst_amount_paise: 0, total_tax_paise: 0, total_paise: 0 };
    const calc = item.is_heading ? zeroCalc : recalculateInvoiceItem(item, isInterstate, exchangeRate);
    return {
      invoice_id: invoice.id,
      sort_order: idx + 1,
      description: item.description,
      hsn_sac: item.hsn_sac || null,
      quantity: item.is_heading ? 1 : item.quantity,
      unit: item.unit,
      is_heading: item.is_heading,
      parent_item_id: null,
      ...calc,
    };
  });

  const { data: insertedTop, error: topError } = await supabase
    .from("invoice_items")
    .insert(topLevelRows)
    .select("id");

  if (topError || !insertedTop) {
    return { error: topError?.message ?? "Failed to insert items." };
  }

  const localIdToDbId: Record<string, string> = {};
  topLevelItems.forEach((item, i) => {
    localIdToDbId[item.local_id] = insertedTop[i].id;
  });

  if (subItems.length > 0) {
    const subRows = subItems.map((item, idx) => {
      const calc = recalculateInvoiceItem(item, isInterstate, exchangeRate);
      return {
        invoice_id: invoice.id,
        sort_order: topLevelItems.length + idx + 1,
        description: item.description,
        hsn_sac: item.hsn_sac || null,
        quantity: item.quantity,
        unit: item.unit,
        is_heading: false,
        parent_item_id: localIdToDbId[item.parent_local_id!] ?? null,
        ...calc,
      };
    });

    const { error: subError } = await supabase.from("invoice_items").insert(subRows);
    if (subError) {
      return { error: subError.message };
    }
  }

  revalidatePath("/invoices");
  updateTag(`invoices:${profile.company_id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return { id: invoice.id };
}

export async function updateInvoice(
  id: string,
  formJson: string
): Promise<{ error?: string }> {
  const profile = await requirePermission("invoices:edit_draft");
  const supabase = createAdminClient();

  const { data: existing } = await supabase
    .from("invoices")
    .select("status, company_id")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (!existing || existing.status !== "draft") {
    return { error: "Only draft invoices can be edited." };
  }

  const payload = JSON.parse(formJson);
  const items: InvoiceLineItemInput[] = payload.items;
  const isGstInvoice: boolean = payload.is_gst_invoice ?? false;
  const currency: string = (payload.currency as string) ?? "INR";
  const exchangeRate: number = currency !== "INR" ? (Number(payload.exchange_rate) || 1) : 1;
  const effectiveIsGst = currency === "INR" ? isGstInvoice : false;

  if (!items || items.length === 0) {
    return { error: "At least one line item is required." };
  }

  // Derive the tax type server-side from the place of supply (defaults to the client's state)
  let isInterstate = false;
  let supplierGstin: string | null = null;
  let placeOfSupplyValue: string | null = payload.place_of_supply || null;
  if (effectiveIsGst) {
    // The client can't change on edit: use the one stored on the invoice
    const { data: inv } = await supabase
      .from("invoices")
      .select("client_id")
      .eq("id", id)
      .single();
    const { data: cl } = inv?.client_id
      ? await supabase.from("clients").select("state_code").eq("id", inv.client_id).single()
      : { data: null };
    const { data: company } = await supabase
      .from("companies")
      .select("gstin, state_code")
      .eq("id", profile.company_id)
      .single();
    const supply = decideSupply({ supplierStateCode: company?.state_code, clientStateCode: cl?.state_code, placeOfSupply: payload.place_of_supply });
    if (!supply.ok) return { error: supply.error };
    supplierGstin = company?.gstin ?? null;
    isInterstate = supply.isInterstate;
    placeOfSupplyValue = supply.place;
  }

  const discountAmountRupees = Number(payload.discount_amount) || 0;
  const totals = recalculateInvoiceTotals(
    items,
    isInterstate,
    discountAmountRupees,
    exchangeRate
  );

  const updates = {
    invoice_date: payload.invoice_date,
    due_date: payload.due_date || null,
    invoice_type: payload.invoice_type || "standard",
    is_gst_invoice: effectiveIsGst,
    currency,
    exchange_rate: exchangeRate,
    supplier_gstin: supplierGstin,
    place_of_supply: placeOfSupplyValue,
    is_interstate: isInterstate,
    subtotal_paise: totals.subtotalPaise,
    discount_amount_paise: totals.discountAmountPaise,
    taxable_amount_paise: totals.taxableAmountPaise,
    cgst_amount_paise: totals.cgstPaise,
    sgst_amount_paise: totals.sgstPaise,
    igst_amount_paise: totals.igstPaise,
    total_tax_paise: totals.totalTaxPaise,
    grand_total_paise: totals.grandTotalPaise,
    outstanding_paise: totals.grandTotalPaise,
    payment_terms: payload.payment_terms || null,
    notes: payload.notes || null,
  };

  const { error: updateError } = await supabase
    .from("invoices")
    .update(updates)
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (updateError) {
    return { error: updateError.message };
  }

  await supabase.from("invoice_items").delete().eq("invoice_id", id);

  const topLevelItems = items.filter((i) => !i.parent_local_id);
  const subItems = items.filter((i) => !!i.parent_local_id);

  const zeroCalc = { rate_paise: 0, discount_amount_paise: 0, taxable_amount_paise: 0, cgst_percent: 0, cgst_amount_paise: 0, sgst_percent: 0, sgst_amount_paise: 0, igst_percent: 0, igst_amount_paise: 0, total_tax_paise: 0, total_paise: 0 };

  const topLevelRows = topLevelItems.map((item, idx) => {
    const calc = item.is_heading ? zeroCalc : recalculateInvoiceItem(item, isInterstate, exchangeRate);
    return {
      invoice_id: id,
      sort_order: idx + 1,
      description: item.description,
      hsn_sac: item.hsn_sac || null,
      quantity: item.is_heading ? 1 : item.quantity,
      unit: item.unit,
      is_heading: item.is_heading,
      parent_item_id: null,
      ...calc,
    };
  });

  const { data: insertedTop, error: topError } = await supabase
    .from("invoice_items")
    .insert(topLevelRows)
    .select("id");

  if (topError || !insertedTop) {
    return { error: topError?.message ?? "Failed to insert items." };
  }

  const localIdToDbId: Record<string, string> = {};
  topLevelItems.forEach((item, i) => {
    localIdToDbId[item.local_id] = insertedTop[i].id;
  });

  if (subItems.length > 0) {
    const subRows = subItems.map((item, idx) => {
      const calc = recalculateInvoiceItem(item, isInterstate, exchangeRate);
      return {
        invoice_id: id,
        sort_order: topLevelItems.length + idx + 1,
        description: item.description,
        hsn_sac: item.hsn_sac || null,
        quantity: item.quantity,
        unit: item.unit,
        is_heading: false,
        parent_item_id: localIdToDbId[item.parent_local_id!] ?? null,
        ...calc,
      };
    });

    const { error: subError } = await supabase.from("invoice_items").insert(subRows);
    if (subError) {
      return { error: subError.message };
    }
  }

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  updateTag(`invoices:${profile.company_id}`);
  updateTag(`invoice:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

export async function issueInvoice(
  id: string
): Promise<{ error?: string }> {
  const profile = await requirePermission("invoices:issue");
  const supabase = createAdminClient();

  const { data: invoice } = await supabase
    .from("invoices")
    .select("status, company_id, invoice_date")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (!invoice || invoice.status !== "draft") {
    return { error: "Only draft invoices can be issued." };
  }

  const { data: numResult, error: numError } = await supabase.rpc(
    "generate_document_number",
    {
      p_company_id: profile.company_id,
      p_document_type: "invoice",
      p_date: invoice.invoice_date,
    }
  );

  if (numError || !numResult) {
    return { error: "Failed to generate invoice number." };
  }

  const { error: updateError } = await supabase
    .from("invoices")
    .update({
      status: "issued",
      invoice_number: numResult,
      issued_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (updateError) {
    return { error: updateError.message };
  }

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  updateTag(`invoices:${profile.company_id}`);
  updateTag(`invoice:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

export async function cancelInvoice(
  id: string,
  reason: string
): Promise<{ error?: string }> {
  const profile = await requirePermission("invoices:cancel");
  const supabase = createAdminClient();

  const { data: invoice } = await supabase
    .from("invoices")
    .select("status, amount_paid_paise, company_id")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (!invoice) {
    return { error: "Invoice not found." };
  }

  if (!reason || reason.trim().length < 3) {
    return { error: "A reason is required to cancel an invoice." };
  }

  if (invoice.status === "cancelled") {
    return { error: "Invoice is already cancelled." };
  }

  if (invoice.status === "paid") {
    return { error: "Cannot cancel a fully paid invoice." };
  }

  if (invoice.amount_paid_paise > 0) {
    return { error: "Cannot cancel an invoice with recorded payments. Reverse payments first." };
  }

  const { error: updateError } = await supabase
    .from("invoices")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancellation_reason: reason.trim(),
    })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (updateError) {
    return { error: updateError.message };
  }

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  updateTag(`invoices:${profile.company_id}`);
  updateTag(`invoice:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

// ── Invoice sending ──────────────────────────────────────────────────────────

export interface InvoiceSendData {
  invoiceId: string;
  accessToken: string | null;
  invoiceNumber: string;
  clientName: string;
  clientEmail: string | null;
  clientPhone: string | null;
  companyName: string;
  companyEmail: string | null;
  companyPhone: string | null;
  grandTotal: string;
  amountPaid: string;
  outstanding: string;
  invoiceDate: string;
  dueDate: string | null;
  status: string;
  upiId: string | null;
}

async function fetchInvoiceSendData(
  companyId: string,
  invoiceId: string
): Promise<InvoiceSendData> {
  "use cache";
  cacheTag(`invoice:${invoiceId}`);
  cacheLife("minutes");
  const admin = createAdminClient();

  const [{ data: invoice }, { data: settings }, { data: company }] = await Promise.all([
    admin
      .from("invoices")
      .select("*, access_token, client:clients(client_name, company_name, email, phone)")
      .eq("id", invoiceId)
      .eq("company_id", companyId)
      .single(),
    admin
      .from("company_settings")
      .select("bank_upi_id")
      .eq("company_id", companyId)
      .single(),
    admin
      .from("companies")
      .select("name, email, phone")
      .eq("id", companyId)
      .single(),
  ]);

  if (!invoice) throw new Error("Invoice not found");

  const client = Array.isArray(invoice.client) ? invoice.client[0] : invoice.client;
  const paise = (n: number) => `₹${(n / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

  return {
    invoiceId,
    accessToken: (invoice as { access_token?: string | null }).access_token ?? null,
    invoiceNumber: invoice.invoice_number ?? "Draft",
    clientName: client?.client_name ?? invoice.client_name_snapshot ?? "Client",
    clientEmail: (client as { email?: string | null })?.email ?? null,
    clientPhone: (client as { phone?: string | null })?.phone ?? null,
    companyName: company?.name ?? "Company",
    companyEmail: company?.email ?? null,
    companyPhone: company?.phone ?? null,
    grandTotal: paise(invoice.grand_total_paise),
    amountPaid: paise(invoice.amount_paid_paise),
    outstanding: paise(invoice.outstanding_paise),
    invoiceDate: invoice.invoice_date,
    dueDate: invoice.due_date ?? null,
    status: invoice.status,
    upiId: settings?.bank_upi_id ?? null,
  };
}

export async function getInvoiceSendData(invoiceId: string): Promise<InvoiceSendData> {
  const profile = await getAuthenticatedProfile();
  return fetchInvoiceSendData(profile.company_id, invoiceId);
}

export async function sendInvoiceByEmail(
  invoiceId: string
): Promise<{ success: boolean; error?: string }> {
  const profile = await requirePermission("invoices:view");

  const { getCompanySmtpConfig } = await import("@/app/actions/company");
  const { createTransporter, formatFrom } = await import("@/lib/email/transporter");
  const { buildInvoiceEmailHtml } = await import("@/lib/email/invoice-template");

  const smtpConfig = await getCompanySmtpConfig(profile.company_id);
  if (!smtpConfig) {
    return {
      success: false,
      error: "Email not configured. Go to Settings → Integrations to set up SMTP.",
    };
  }

  const data = await getInvoiceSendData(invoiceId);
  if (!data.clientEmail) {
    return { success: false, error: "Client has no email address on file." };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://app.paprnow.in";
  const pdfUrl = data.accessToken
    ? `${appUrl}/api/invoices/${invoiceId}/pdf?token=${data.accessToken}`
    : `${appUrl}/api/invoices/${invoiceId}/pdf`;

  const html = buildInvoiceEmailHtml({
    invoiceNumber: data.invoiceNumber,
    clientName: data.clientName,
    companyName: data.companyName,
    companyEmail: data.companyEmail,
    companyPhone: data.companyPhone,
    invoiceDate: data.invoiceDate,
    dueDate: data.dueDate,
    grandTotal: data.grandTotal,
    amountPaid: data.amountPaid,
    outstanding: data.outstanding,
    status: data.status,
    pdfUrl,
    upiId: data.upiId,
  });

  try {
    const transporter = createTransporter(smtpConfig);
    await transporter.sendMail({
      from: formatFrom(smtpConfig),
      to: data.clientEmail,
      subject: `Invoice ${data.invoiceNumber} from ${data.companyName}`,
      html,
    });
    return { success: true };
  } catch (e: unknown) {
    console.error("Email send failed:", e);
    return { success: false, error: "Failed to send email. Check your SMTP settings." };
  }
}

export async function deleteInvoice(
  id: string
): Promise<{ error?: string }> {
  const profile = await requireRole("owner", "super_admin");
  const admin = createAdminClient();

  const { data: invoice } = await admin
    .from("invoices")
    .select("id, status, invoice_number, issued_at")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .eq("is_deleted", false)
    .single();

  if (!invoice) return { error: "Invoice not found." };

  // Once an invoice has a number it is a billing record: it can be cancelled (with a reason) but never trashed.
  if (invoice.status !== "draft" || invoice.invoice_number || invoice.issued_at) {
    return { error: "Issued, paid or cancelled invoices cannot be deleted. Cancel the invoice with a reason instead." };
  }

  const { error } = await admin
    .from("invoices")
    .update({ is_deleted: true, deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) return { error: "Failed to move invoice to trash." };

  revalidatePath("/invoices");
  revalidatePath("/trash");
  updateTag(`invoices:${profile.company_id}`);
  updateTag(`invoice:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  redirect("/invoices");
}

export async function restoreInvoice(
  id: string
): Promise<{ error?: string }> {
  const profile = await requireRole("owner", "super_admin");
  const admin = createAdminClient();

  const { error } = await admin
    .from("invoices")
    .update({ is_deleted: false, deleted_at: null })
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) return { error: "Failed to restore invoice." };

  revalidatePath("/invoices");
  revalidatePath("/trash");
  updateTag(`invoices:${profile.company_id}`);
  updateTag(`invoice:${id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

export async function permanentlyDeleteInvoice(
  id: string
): Promise<{ error?: string }> {
  const profile = await requireRole("owner", "super_admin");
  const admin = createAdminClient();

  const { data: invoice } = await admin
    .from("invoices")
    .select("amount_paid_paise, status, invoice_number, issued_at")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (!invoice) return { error: "Invoice not found." };
  if ((invoice.amount_paid_paise ?? 0) > 0) {
    return { error: "Cannot permanently delete an invoice with recorded payments." };
  }
  // A numbered invoice must stay on record so numbers stay unique and sequential.
  if (invoice.invoice_number || invoice.issued_at || invoice.status !== "draft") {
    return { error: "Only drafts that were never issued can be permanently deleted. Restore this invoice and cancel it with a reason instead." };
  }

  const { error } = await admin
    .from("invoices")
    .delete()
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (error) return { error: "Failed to permanently delete invoice." };

  revalidatePath("/trash");
  updateTag(`invoices:${profile.company_id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

export async function getAcceptedProposals(): Promise<
  { id: string; project_title: string; proposal_number: string | null; client_id: string }[]
> {
  const profile = await getAuthenticatedProfile();
  const supabase = await createClient();

  const { data } = await supabase
    .from("proposals")
    .select("id, project_title, proposal_number, client_id")
    .eq("company_id", profile.company_id)
    .eq("status", "accepted")
    .order("approved_at", { ascending: false });

  return data ?? [];
}

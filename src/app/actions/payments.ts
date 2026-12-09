"use server";

import { redirect } from "next/navigation";
import { revalidatePath, cacheTag, cacheLife, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getAuthenticatedProfile,
  requirePermission,
} from "@/lib/auth/guard";
import { createNotification } from "@/app/actions/notifications";
import { formatCurrency } from "@/lib/calculations/money";
import { rupeesToPaise } from "@/lib/calculations/money";
import type { Payment, UserRole } from "@/types";

export interface PaymentWithRelations extends Omit<Payment, "invoice" | "client"> {
  invoice: { invoice_number: string | null; grand_total_paise: number; client_name_snapshot: string }[] | null;
  client: { client_name: string; company_name: string | null }[] | null;
}

async function fetchPaymentsList(companyId: string): Promise<PaymentWithRelations[]> {
  "use cache";
  cacheTag(`payments:${companyId}`);
  cacheLife("minutes");
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("payments")
    .select(
      "*, invoice:invoices(invoice_number, grand_total_paise, client_name_snapshot), client:clients(client_name, company_name)"
    )
    .eq("company_id", companyId)
    .order("payment_date", { ascending: false });
  if (error) throw new Error("Failed to load payments");
  return (data ?? []) as PaymentWithRelations[];
}

export async function getPayments(): Promise<PaymentWithRelations[]> {
  const profile = await getAuthenticatedProfile();
  return fetchPaymentsList(profile.company_id);
}

export async function getPayment(id: string): Promise<PaymentWithRelations> {
  const profile = await getAuthenticatedProfile();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("payments")
    .select(
      "*, invoice:invoices(invoice_number, grand_total_paise, client_name_snapshot), client:clients(client_name, company_name)"
    )
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (error || !data) {
    redirect("/payments");
  }

  return data as PaymentWithRelations;
}

export async function getPaymentsForInvoice(
  invoiceId: string
): Promise<Payment[]> {
  const profile = await getAuthenticatedProfile();
  const supabase = await createClient();

  const { data } = await supabase
    .from("payments")
    .select("*")
    .eq("invoice_id", invoiceId)
    .eq("company_id", profile.company_id)
    .order("payment_date", { ascending: false });

  return (data ?? []) as Payment[];
}

interface InvoiceForPayment {
  id: string;
  invoice_number: string | null;
  client_name_snapshot: string;
  client_id: string;
  grand_total_paise: number;
  outstanding_paise: number;
  status: string;
}

export async function getPayableInvoices(): Promise<InvoiceForPayment[]> {
  const profile = await getAuthenticatedProfile();
  const supabase = await createClient();

  const { data } = await supabase
    .from("invoices")
    .select(
      "id, invoice_number, client_name_snapshot, client_id, grand_total_paise, outstanding_paise, status"
    )
    .eq("company_id", profile.company_id)
    .in("status", ["issued", "partially_paid", "overdue"])
    .gt("outstanding_paise", 0)
    .order("invoice_date", { ascending: false });

  return (data ?? []) as InvoiceForPayment[];
}

export async function recordPayment(formJson: string): Promise<{
  error?: string;
  id?: string;
}> {
  const profile = await requirePermission("payments:record");
  const supabase = await createClient();        // read-only: invoice lookup
  const admin = createAdminClient();            // write: bypasses RLS
  const payload = JSON.parse(formJson);

  const invoiceId: string = payload.invoice_id;
  const amountRupees = Number(payload.amount);

  if (!invoiceId) {
    return { error: "Please select an invoice." };
  }
  if (!amountRupees || amountRupees <= 0) {
    return { error: "Payment amount must be greater than zero." };
  }

  const { data: invoice } = await supabase
    .from("invoices")
    .select("id, client_id, outstanding_paise, status, company_id")
    .eq("id", invoiceId)
    .eq("company_id", profile.company_id)
    .single();

  if (!invoice) {
    return { error: "Invoice not found." };
  }

  if (!["issued", "partially_paid", "overdue"].includes(invoice.status)) {
    return { error: "Payment can only be recorded against issued, partially paid, or overdue invoices." };
  }

  const amountPaise = rupeesToPaise(amountRupees);

  if (amountPaise > invoice.outstanding_paise) {
    return { error: "Payment amount exceeds outstanding balance." };
  }

  const { data: payment, error: paymentError } = await admin
    .from("payments")
    .insert({
      company_id: profile.company_id,
      invoice_id: invoiceId,
      client_id: invoice.client_id,
      payment_date:
        payload.payment_date || new Date().toISOString().slice(0, 10),
      amount_paise: amountPaise,
      payment_method: payload.payment_method || "bank_transfer",
      transaction_id: payload.transaction_id || null,
      bank_reference: payload.bank_reference || null,
      notes: payload.notes || null,
      recorded_by: profile.id,
    })
    .select("id")
    .single();

  if (paymentError || !payment) {
    return { error: paymentError?.message ?? "Failed to record payment." };
  }

  const newOutstanding = invoice.outstanding_paise - amountPaise;
  const newStatus = newOutstanding <= 0 ? "paid" : "partially_paid";

  const { data: currentInvoice } = await supabase
    .from("invoices")
    .select("amount_paid_paise")
    .eq("id", invoiceId)
    .single();

  const { error: invoiceUpdateError } = await admin
    .from("invoices")
    .update({
      amount_paid_paise: (currentInvoice?.amount_paid_paise ?? 0) + amountPaise,
      outstanding_paise: newOutstanding,
      status: newStatus,
    })
    .eq("id", invoiceId)
    .eq("company_id", profile.company_id);

  if (invoiceUpdateError) {
    return { error: "Payment recorded but failed to update invoice balance." };
  }

  await createNotification({
    company_id: profile.company_id,
    type: "payment_recorded",
    title: newStatus === "paid" ? "Invoice fully paid" : "Payment recorded",
    body: `${formatCurrency(amountPaise)} received`,
    link: `/invoices/${invoiceId}`,
  });

  revalidatePath("/payments");
  revalidatePath("/invoices");
  revalidatePath(`/invoices/${invoiceId}`);
  updateTag(`payments:${profile.company_id}`);
  updateTag(`invoices:${profile.company_id}`);
  updateTag(`invoice:${invoiceId}`);
  updateTag(`dashboard:${profile.company_id}`);
  return { id: payment.id };
}

export async function deletePayment(id: string): Promise<{ error?: string }> {
  const profile = await requirePermission("payments:record");
  const supabase = await createClient();
  const admin = createAdminClient();

  const { data: payment } = await supabase
    .from("payments")
    .select("id, invoice_id, amount_paise, company_id")
    .eq("id", id)
    .eq("company_id", profile.company_id)
    .single();

  if (!payment) {
    return { error: "Payment not found." };
  }

  const { error: deleteError } = await admin
    .from("payments")
    .delete()
    .eq("id", id)
    .eq("company_id", profile.company_id);

  if (deleteError) {
    return { error: deleteError.message };
  }

  const { data: invoice } = await supabase
    .from("invoices")
    .select("amount_paid_paise, outstanding_paise, grand_total_paise, status")
    .eq("id", payment.invoice_id)
    .single();

  if (invoice) {
    const newPaid = Math.max(0, invoice.amount_paid_paise - payment.amount_paise);
    const newOutstanding = invoice.grand_total_paise - newPaid;
    let newStatus = invoice.status;

    if (newPaid === 0 && ["paid", "partially_paid"].includes(invoice.status)) {
      newStatus = "issued";
    } else if (newPaid > 0 && newOutstanding > 0) {
      newStatus = "partially_paid";
    }

    await admin
      .from("invoices")
      .update({
        amount_paid_paise: newPaid,
        outstanding_paise: newOutstanding,
        status: newStatus,
      })
      .eq("id", payment.invoice_id);
  }

  revalidatePath("/payments");
  revalidatePath("/invoices");
  revalidatePath(`/invoices/${payment.invoice_id}`);
  updateTag(`payments:${profile.company_id}`);
  updateTag(`invoices:${profile.company_id}`);
  updateTag(`invoice:${payment.invoice_id}`);
  updateTag(`dashboard:${profile.company_id}`);
  return {};
}

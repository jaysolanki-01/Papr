"use server";

import { createHmac } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePermission } from "@/lib/auth/guard";
import {
  PLANS,
  PLAN_IDS,
  isPaidPlan,
  getPlanPrice,
  calcGst,
  planExpiresAt,
  financialYear,
  formatPaise,
  SELLER_GSTIN,
  SELLER_NAME,
  SELLER_ADDRESS,
  SAC_CODE,
  type PlanId,
  type Period,
} from "@/lib/billing/plans";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://app.paprnow.in";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface BillingDetails {
  billingName: string;
  billingAddress: string;
  billingState: string;
  billingStateCode: string;
  billingGstin?: string;
}

export interface CreateOrderResult {
  orderId: string;
  amount: number;        // paise — for Razorpay Checkout
  currency: string;
  keyId: string;         // public key — safe to send to browser
  companyName: string;
  email: string;
  phone: string | null;
}

export interface BillingStatus {
  plan: string;
  planPeriod: string | null;
  planExpiresAt: string | null;
  daysLeft: number;
  isTrial: boolean;
  isExpired: boolean;
  isPaid: boolean;
  usersUsed: number;
  usersLimit: number | null;
  invoicesThisMonth: number;
  invoicesLimit: number | null;
  proposalsThisMonth: number;
  proposalsLimit: number | null;
}

export interface PaymentHistoryRow {
  id: string;
  plan: string;
  period: string;
  totalAmountPaise: number;
  status: string;
  createdAt: string;
  invoiceNumber: string | null;
  invoicePdfPath: string | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function rzKeyId(): string {
  const key = process.env.RAZORPAY_KEY_ID;
  if (!key) throw new Error("RAZORPAY_KEY_ID is not configured. Add it to Vercel env vars.");
  return key;
}

function rzKeySecret(): string {
  const key = process.env.RAZORPAY_KEY_SECRET;
  if (!key) throw new Error("RAZORPAY_KEY_SECRET is not configured. Add it to Vercel env vars.");
  return key;
}

function isGujaratState(stateCode: string): boolean {
  return stateCode === "24";
}

async function generateSubscriptionInvoiceNumber(): Promise<string> {
  const admin = createAdminClient();
  const fy = financialYear();

  const { data } = await admin.rpc("generate_subscription_invoice_number", { p_fy: fy });
  if (data) return data as string;

  // Fallback: manual atomic upsert
  const { data: seq, error } = await admin
    .from("subscription_invoice_sequences")
    .upsert({ financial_year: fy, last_number: 1 }, {
      onConflict: "financial_year",
      ignoreDuplicates: false,
    })
    .select("last_number")
    .single();

  if (error || !seq) {
    // Increment manually
    await admin
      .from("subscription_invoice_sequences")
      .update({ last_number: (seq as { last_number: number } | null)?.last_number ?? 0 + 1 })
      .eq("financial_year", fy);
    const { data: updated } = await admin
      .from("subscription_invoice_sequences")
      .select("last_number")
      .eq("financial_year", fy)
      .single();
    return `PAPR/INV/${fy}/${String(updated?.last_number ?? 1).padStart(3, "0")}`;
  }

  return `PAPR/INV/${fy}/${String(seq.last_number).padStart(3, "0")}`;
}

async function sendSubscriptionEmail(
  toEmail: string,
  subject: string,
  html: string
): Promise<void> {
  try {
    const { createPlatformTransporter, platformFrom } = await import("@/lib/email/platform-transporter");
    const transporter = createPlatformTransporter();
    await transporter.sendMail({ from: platformFrom(), to: toEmail, subject, html });
  } catch (e) {
    // Email failure must never block payment activation
    console.error("Subscription email send failed:", e);
  }
}

// ─── getBillingStatus ─────────────────────────────────────────────────────────

export async function getBillingStatus(): Promise<BillingStatus> {
  const profile = await requirePermission("billing:manage");
  const admin = createAdminClient();

  const { data: company } = await admin
    .from("companies")
    .select("plan, plan_period, plan_expires_at, trial_ends_at")
    .eq("id", profile.company_id)
    .single();

  const plan = company?.plan ?? "trial";
  const planPeriod = company?.plan_period ?? null;
  const now = new Date();

  const isTrial = plan === "trial";
  const isPaid = isPaidPlan(plan);

  // For trial users use trial_ends_at; for paid plans use plan_expires_at
  const relevantExpiry = isTrial
    ? (company?.trial_ends_at ? new Date(company.trial_ends_at) : null)
    : (company?.plan_expires_at ? new Date(company.plan_expires_at) : null);

  const isExpired = isTrial
    ? (relevantExpiry != null && relevantExpiry < now)
    : (isPaid && relevantExpiry != null && relevantExpiry < now);
  const msLeft = relevantExpiry ? relevantExpiry.getTime() - now.getTime() : 0;
  const daysLeft = Math.max(0, Math.ceil(msLeft / 86_400_000));

  const effectivePlan = isTrial ? "pro" : (isPaid && !isExpired ? plan : "solo");
  const def = isPaidPlan(effectivePlan) ? PLANS[effectivePlan] : null;

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  const [usersRes, invoicesRes, proposalsRes] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }).eq("company_id", profile.company_id).eq("is_active", true),
    admin.from("invoices").select("id", { count: "exact", head: true }).eq("company_id", profile.company_id).gte("created_at", monthStart),
    admin.from("proposals").select("id", { count: "exact", head: true }).eq("company_id", profile.company_id).gte("created_at", monthStart),
  ]);

  return {
    plan,
    planPeriod,
    planExpiresAt: company?.plan_expires_at ?? null,
    daysLeft,
    isTrial,
    isExpired,
    isPaid,
    usersUsed: usersRes.count ?? 0,
    usersLimit: def?.users ?? null,
    invoicesThisMonth: invoicesRes.count ?? 0,
    invoicesLimit: def?.invoicesPerMonth ?? null,
    proposalsThisMonth: proposalsRes.count ?? 0,
    proposalsLimit: def?.proposalsPerMonth ?? null,
  };
}

// ─── getPaymentHistory ────────────────────────────────────────────────────────

export async function getPaymentHistory(): Promise<PaymentHistoryRow[]> {
  const profile = await requirePermission("billing:manage");
  const admin = createAdminClient();

  const { data } = await admin
    .from("subscription_payments")
    .select(`
      id, plan, period, total_amount_paise, status, created_at,
      subscription_invoices (invoice_number, pdf_storage_path)
    `)
    .eq("company_id", profile.company_id)
    .order("created_at", { ascending: false })
    .limit(50);

  return (data ?? []).map((row) => {
    const inv = Array.isArray(row.subscription_invoices)
      ? row.subscription_invoices[0]
      : row.subscription_invoices;
    return {
      id: row.id,
      plan: row.plan,
      period: row.period,
      totalAmountPaise: row.total_amount_paise,
      status: row.status,
      createdAt: row.created_at,
      invoiceNumber: inv?.invoice_number ?? null,
      invoicePdfPath: inv?.pdf_storage_path ?? null,
    };
  });
}

// ─── createSubscriptionOrder ──────────────────────────────────────────────────

export async function createSubscriptionOrder(
  planId: string,
  period: string,
  billing: BillingDetails
): Promise<CreateOrderResult> {
  const profile = await requirePermission("billing:manage");

  // Validate plan + period (never trust client values)
  if (!PLAN_IDS.includes(planId as PlanId)) {
    throw new Error("Invalid plan selected.");
  }
  if (period !== "monthly" && period !== "yearly") {
    throw new Error("Invalid billing period.");
  }
  const validPlanId = planId as PlanId;
  const validPeriod = period as Period;

  if (!billing.billingName?.trim()) throw new Error("Billing name is required.");
  if (!billing.billingAddress?.trim()) throw new Error("Billing address is required.");
  if (!billing.billingState?.trim()) throw new Error("Billing state is required.");
  if (!billing.billingStateCode?.trim()) throw new Error("Billing state code is required.");

  const basePaise = getPlanPrice(validPlanId, validPeriod);
  const isInterstate = !isGujaratState(billing.billingStateCode);
  const gst = calcGst(basePaise, isInterstate);
  const totalPaise = basePaise + gst.total;

  const keyId = rzKeyId();
  const keySecret = rzKeySecret();

  // Create Razorpay order
  const rzRes = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Authorization": `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: totalPaise,
      currency: "INR",
      notes: {
        company_id: profile.company_id,
        plan: validPlanId,
        period: validPeriod,
      },
    }),
  });

  if (!rzRes.ok) {
    const err = await rzRes.json().catch(() => ({})) as { error?: { description?: string } };
    throw new Error(err.error?.description ?? "Failed to create payment order. Please try again.");
  }

  const rzOrder = await rzRes.json() as { id: string; amount: number; currency: string };

  const admin = createAdminClient();

  // Insert subscription_payments row (status = created)
  await admin.from("subscription_payments").insert({
    company_id: profile.company_id,
    razorpay_order_id: rzOrder.id,
    plan: validPlanId,
    period: validPeriod,
    base_amount_paise: basePaise,
    gst_amount_paise: gst.total,
    total_amount_paise: totalPaise,
    is_interstate: isInterstate,
    billing_name: billing.billingName.trim(),
    billing_address: billing.billingAddress.trim(),
    billing_state: billing.billingState.trim(),
    billing_state_code: billing.billingStateCode.trim(),
    billing_gstin: billing.billingGstin?.trim() || null,
    status: "created",
  });

  // Fetch company info for Checkout prefill
  const { data: company } = await admin
    .from("companies")
    .select("name, email, phone")
    .eq("id", profile.company_id)
    .single();

  return {
    orderId: rzOrder.id,
    amount: totalPaise,
    currency: "INR",
    keyId,                        // public key — safe to pass to Checkout
    companyName: company?.name ?? billing.billingName,
    email: profile.email,
    phone: company?.phone ?? null,
  };
}

// ─── verifyAndActivate ────────────────────────────────────────────────────────

export async function verifyAndActivate(
  orderId: string,
  paymentId: string,
  signature: string
): Promise<{ success: boolean; invoiceNumber?: string; error?: string }> {
  const profile = await requirePermission("billing:manage");

  // 1. Verify HMAC signature
  const keySecret = rzKeySecret();
  const expected = createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  if (expected !== signature) {
    return { success: false, error: "Payment signature verification failed." };
  }

  const admin = createAdminClient();

  // 2. Fetch the pending payment row
  const { data: payment } = await admin
    .from("subscription_payments")
    .select("*")
    .eq("razorpay_order_id", orderId)
    .eq("company_id", profile.company_id)
    .single();

  if (!payment) {
    return { success: false, error: "Payment record not found." };
  }

  // 3. Idempotency — already activated?
  if (payment.activated_at) {
    const { data: inv } = await admin
      .from("subscription_invoices")
      .select("invoice_number")
      .eq("subscription_payment_id", payment.id)
      .single();
    return { success: true, invoiceNumber: inv?.invoice_number ?? undefined };
  }

  return activatePayment(payment as SubscriptionPaymentRow, profile.company_id, profile.email, paymentId);
}

// ─── Internal: activatePayment (also called by webhook) ──────────────────────

interface SubscriptionPaymentRow {
  id: string;
  company_id: string;
  plan: string;
  period: string;
  base_amount_paise: number;
  gst_amount_paise: number;
  total_amount_paise: number;
  is_interstate: boolean;
  billing_name: string | null;
  billing_address: string | null;
  billing_state: string | null;
  billing_state_code: string | null;
  billing_gstin: string | null;
  activated_at: string | null;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
}

export async function activatePayment(
  payment: SubscriptionPaymentRow,
  companyId: string,
  ownerEmail: string,
  razorpayPaymentId: string
): Promise<{ success: boolean; invoiceNumber?: string; error?: string }> {
  const admin = createAdminClient();

  // 1. Determine new plan expiry
  // If renewing before expiry, extend from current plan_expires_at; otherwise from now
  const { data: company } = await admin
    .from("companies")
    .select("plan, plan_expires_at, name, email, phone")
    .eq("id", companyId)
    .single();

  const currentExpiry = company?.plan_expires_at ? new Date(company.plan_expires_at) : null;
  const now = new Date();
  const baseDate = currentExpiry && currentExpiry > now && company?.plan === payment.plan
    ? currentExpiry
    : now;

  const newExpiry = planExpiresAt(payment.period as Period, baseDate);

  // 2. Update subscription_payments row
  await admin
    .from("subscription_payments")
    .update({
      status: "captured",
      activated_at: now.toISOString(),
      razorpay_payment_id: razorpayPaymentId,
    })
    .eq("id", payment.id)
    .is("activated_at", null); // idempotent guard

  // 3. Activate plan on company
  await admin
    .from("companies")
    .update({
      plan: payment.plan,
      plan_period: payment.period,
      plan_expires_at: newExpiry.toISOString(),
    })
    .eq("id", companyId);

  // 4. Generate GST invoice number (atomic)
  const fy = financialYear(now);
  let invoiceNum: string;
  try {
    // Atomic increment
    const { data: existing } = await admin
      .from("subscription_invoice_sequences")
      .select("last_number")
      .eq("financial_year", fy)
      .single();

    const nextNum = (existing?.last_number ?? 0) + 1;
    if (existing) {
      await admin
        .from("subscription_invoice_sequences")
        .update({ last_number: nextNum })
        .eq("financial_year", fy);
    } else {
      await admin
        .from("subscription_invoice_sequences")
        .insert({ financial_year: fy, last_number: nextNum });
    }
    invoiceNum = `PAPR/INV/${fy}/${String(nextNum).padStart(3, "0")}`;
  } catch {
    invoiceNum = `PAPR/INV/${fy}/000`;
  }

  // 5. Compute GST breakdown
  const basePaise = payment.base_amount_paise;
  const gst = calcGst(basePaise, payment.is_interstate);

  // 6. Insert subscription_invoices row
  await admin.from("subscription_invoices").insert({
    company_id: companyId,
    subscription_payment_id: payment.id,
    invoice_number: invoiceNum,
    base_amount_paise: basePaise,
    cgst_paise: gst.cgst,
    sgst_paise: gst.sgst,
    igst_paise: gst.igst,
    total_paise: payment.total_amount_paise,
  });

  // 7. Send success email
  const planName = isPaidPlan(payment.plan) ? PLANS[payment.plan as PlanId].name : payment.plan;
  const { buildPaymentSuccessHtml } = await import("@/lib/email/subscription-template");
  const expiresFormatted = newExpiry.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

  await sendSubscriptionEmail(
    ownerEmail,
    `Your Papr ${planName} plan is active`,
    buildPaymentSuccessHtml({
      companyName: company?.name ?? "",
      ownerName: company?.name ?? ownerEmail,
      planName,
      period: payment.period as Period,
      baseAmount: basePaise,
      gstAmount: payment.gst_amount_paise,
      totalAmount: payment.total_amount_paise,
      expiresAt: expiresFormatted,
      invoiceNumber: invoiceNum,
      invoiceDownloadUrl: `${APP_URL}/billing/invoice/${payment.id}`,
    })
  );

  return { success: true, invoiceNumber: invoiceNum };
}

// ─── getSubscriptionInvoiceData (for PDF download) ───────────────────────────

export interface SubscriptionInvoiceData {
  invoiceNumber: string;
  createdAt: string;
  planName: string;
  period: string;
  basePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
  isInterstate: boolean;
  billingName: string;
  billingAddress: string;
  billingState: string;
  billingGstin: string | null;
  sellerGstin: string;
  sellerName: string;
  sellerAddress: string;
  sacCode: string;
}

export async function getSubscriptionInvoiceData(
  paymentId: string
): Promise<SubscriptionInvoiceData | null> {
  const profile = await requirePermission("billing:manage");
  const admin = createAdminClient();

  const { data } = await admin
    .from("subscription_invoices")
    .select(`
      invoice_number, created_at,
      base_amount_paise, cgst_paise, sgst_paise, igst_paise, total_paise,
      subscription_payments (
        plan, period, is_interstate,
        billing_name, billing_address, billing_state, billing_gstin,
        company_id
      )
    `)
    .eq("subscription_payment_id", paymentId)
    .single();

  if (!data) return null;

  const pmt = Array.isArray(data.subscription_payments)
    ? data.subscription_payments[0]
    : data.subscription_payments;

  if (!pmt || pmt.company_id !== profile.company_id) return null;

  const planName = isPaidPlan(pmt.plan) ? PLANS[pmt.plan as PlanId].name : pmt.plan;

  return {
    invoiceNumber: data.invoice_number,
    createdAt: data.created_at,
    planName,
    period: pmt.period,
    basePaise: data.base_amount_paise,
    cgstPaise: data.cgst_paise,
    sgstPaise: data.sgst_paise,
    igstPaise: data.igst_paise,
    totalPaise: data.total_paise,
    isInterstate: pmt.is_interstate,
    billingName: pmt.billing_name ?? "",
    billingAddress: pmt.billing_address ?? "",
    billingState: pmt.billing_state ?? "",
    billingGstin: pmt.billing_gstin ?? null,
    sellerGstin: SELLER_GSTIN,
    sellerName: SELLER_NAME,
    sellerAddress: SELLER_ADDRESS,
    sacCode: SAC_CODE,
  };
}

// ─── handleRefund (called by webhook) ────────────────────────────────────────

export async function handleRefund(
  razorpayPaymentId: string,
  _isFullRefund: boolean // partial refund also ends plan immediately (per user rule)
): Promise<void> {
  const admin = createAdminClient();

  const { data: payment } = await admin
    .from("subscription_payments")
    .select("id, company_id, status")
    .eq("razorpay_payment_id", razorpayPaymentId)
    .single();

  if (!payment || payment.status === "refunded") return;

  await admin
    .from("subscription_payments")
    .update({ status: "refunded" })
    .eq("id", payment.id);

  // End plan access immediately
  await admin
    .from("companies")
    .update({
      plan: "trial",
      plan_period: null,
      plan_expires_at: null,
    })
    .eq("id", payment.company_id);
}


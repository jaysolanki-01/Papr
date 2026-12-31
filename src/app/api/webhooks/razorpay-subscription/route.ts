import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { activatePayment, handleRefund } from "@/app/actions/billing";

// This webhook handles Papr's OWN subscription billing.
// It is completely separate from /api/webhooks/razorpay which handles
// per-company invoice payment links.

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  const secret = process.env.RAZORPAY_SUBSCRIPTION_WEBHOOK_SECRET;

  if (!secret) {
    console.error("RAZORPAY_SUBSCRIPTION_WEBHOOK_SECRET is not configured");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  const expected = createHmac("sha256", secret).update(body).digest("hex");
  if (expected !== signature) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: RazorpayWebhookEvent;
  try {
    event = JSON.parse(body) as RazorpayWebhookEvent;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    if (event.event === "payment.captured") {
      await handlePaymentCaptured(event);
    } else if (event.event === "payment.failed") {
      await handlePaymentFailed(event);
    } else if (event.event === "refund.created") {
      await handleRefundCreated(event);
    }
  } catch (err) {
    console.error(`Subscription webhook error (${event.event}):`, err);
    // Return 200 to acknowledge receipt — Razorpay retries on non-2xx
    return NextResponse.json({ ok: true, warning: "Internal error logged" });
  }

  return NextResponse.json({ ok: true });
}

async function handlePaymentCaptured(event: RazorpayWebhookEvent) {
  const payment = event.payload?.payment?.entity;
  if (!payment?.order_id || !payment?.id) return;

  const admin = createAdminClient();

  // Look up the subscription_payments row
  const { data: subPayment } = await admin
    .from("subscription_payments")
    .select("*, companies(email, name)")
    .eq("razorpay_order_id", payment.order_id)
    .single();

  if (!subPayment || subPayment.activated_at) return; // already activated

  const companyRow = Array.isArray(subPayment.companies)
    ? subPayment.companies[0]
    : subPayment.companies;

  const ownerEmail = companyRow?.email ?? "";

  await activatePayment(
    subPayment as Parameters<typeof activatePayment>[0],
    subPayment.company_id,
    ownerEmail,
    payment.id
  );
}

async function handlePaymentFailed(event: RazorpayWebhookEvent) {
  const payment = event.payload?.payment?.entity;
  if (!payment?.order_id) return;

  const admin = createAdminClient();

  await admin
    .from("subscription_payments")
    .update({ status: "failed" })
    .eq("razorpay_order_id", payment.order_id)
    .eq("status", "created");
}

async function handleRefundCreated(event: RazorpayWebhookEvent) {
  const refund = event.payload?.refund?.entity;
  if (!refund?.payment_id) return;

  await handleRefund(refund.payment_id, true);
}

// ─── Razorpay webhook event types (minimal) ──────────────────────────────────

interface RazorpayWebhookEvent {
  event: string;
  payload: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        status?: string;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        amount?: number;
      };
    };
  };
}

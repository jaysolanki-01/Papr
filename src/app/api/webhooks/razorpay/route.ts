import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyRazorpaySignature, paymentLinkDecision } from "@/lib/razorpay-webhook";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  // Fail closed: without a secret we cannot tell Razorpay from anyone else, so accept nothing.
  if (!secret) {
    console.error("razorpay webhook: RAZORPAY_WEBHOOK_SECRET is not set; request rejected");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  }
  if (!verifyRazorpaySignature(body, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: { event: string; payload: { payment_link?: { entity?: { id?: string; status?: string; notes?: Record<string, string> } } } };
  try {
    event = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (event.event === "payment_link.paid") {
    const entity = event.payload?.payment_link?.entity;
    const invoiceId = entity?.notes?.invoice_id;
    const paymentLinkId = entity?.id;

    if (invoiceId) {
      const admin = createAdminClient();

      const { data: invoice } = await admin
        .from("invoices")
        .select("id, company_id, status, amount_paid_paise, outstanding_paise, razorpay_payment_link_id")
        .eq("id", invoiceId)
        .maybeSingle();

      const decision = paymentLinkDecision(invoice, paymentLinkId);
      if (invoice && decision.ok) {
        const { error: payErr } = await admin.from("payments").insert({
          company_id: invoice.company_id,
          invoice_id: invoiceId,
          amount_paise: decision.amountPaise,
          payment_date: new Date().toISOString().slice(0, 10),
          payment_method: "razorpay",
          reference: paymentLinkId ?? null,
          notes: "Auto-recorded via Razorpay payment link",
        });
        if (payErr) {
          // Non-2xx makes Razorpay retry later
          console.error("razorpay webhook: could not record payment", payErr.code);
          return NextResponse.json({ error: "Could not record payment" }, { status: 500 });
        }

        await admin
          .from("invoices")
          .update({
            status: "paid",
            amount_paid_paise: (invoice.amount_paid_paise ?? 0) + decision.amountPaise,
            outstanding_paise: 0,
            razorpay_payment_link_status: "paid",
          })
          .eq("id", invoiceId)
          .neq("status", "paid");
      } else if (!decision.ok) {
        console.warn("razorpay webhook: ignored paid event:", decision.reason);
      }
    }
  }

  return NextResponse.json({ ok: true });
}

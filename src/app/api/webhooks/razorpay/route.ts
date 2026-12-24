import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createHmac } from "crypto";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  // Verify webhook signature
  if (secret) {
    const expected = createHmac("sha256", secret).update(body).digest("hex");
    if (expected !== signature) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }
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

      // Fetch current invoice
      const { data: invoice } = await admin
        .from("invoices")
        .select("id, grand_total_paise, status")
        .eq("id", invoiceId)
        .single();

      if (invoice && invoice.status !== "paid") {
        await admin
          .from("invoices")
          .update({
            status: "paid",
            amount_paid_paise: invoice.grand_total_paise,
            outstanding_paise: 0,
            razorpay_payment_link_status: "paid",
          })
          .eq("id", invoiceId);

        // Record a payment entry
        await admin.from("payments").insert({
          company_id: (await admin.from("invoices").select("company_id").eq("id", invoiceId).single()).data?.company_id,
          invoice_id: invoiceId,
          amount_paise: invoice.grand_total_paise,
          payment_date: new Date().toISOString().slice(0, 10),
          payment_method: "razorpay",
          reference: paymentLinkId ?? null,
          notes: "Auto-recorded via Razorpay payment link",
        });
      }
    }
  }

  return NextResponse.json({ ok: true });
}

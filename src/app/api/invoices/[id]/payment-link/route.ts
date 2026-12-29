import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { decrypt } from "@/lib/crypto/encrypt";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://app.paprnow.in";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const profile = await getAuthenticatedProfile();
    const admin = createAdminClient();

    // Fetch invoice
    const { data: invoice, error: invErr } = await admin
      .from("invoices")
      .select("id, invoice_number, grand_total_paise, outstanding_paise, client_name_snapshot, company_id, status, razorpay_payment_link_url, client:clients(email, phone)")
      .eq("id", id)
      .eq("company_id", profile.company_id)
      .single();

    if (invErr || !invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    if (invoice.status === "paid" || invoice.status === "cancelled") {
      return NextResponse.json({ error: "Cannot create payment link for this invoice" }, { status: 400 });
    }

    // Return existing link if already created
    if (invoice.razorpay_payment_link_url) {
      return NextResponse.json({ url: invoice.razorpay_payment_link_url });
    }

    // Fetch Razorpay credentials
    const { data: settings } = await admin
      .from("company_settings")
      .select("razorpay_key_id, razorpay_key_secret")
      .eq("company_id", profile.company_id)
      .single();

    if (!settings?.razorpay_key_id || !settings?.razorpay_key_secret) {
      return NextResponse.json({ error: "Razorpay not configured. Add your API keys in Settings → Integrations." }, { status: 400 });
    }

    const client = Array.isArray(invoice.client) ? invoice.client[0] : invoice.client;
    const amountPaise = invoice.outstanding_paise;

    // Create Razorpay Payment Link
    const payload = {
      amount: amountPaise,
      currency: "INR",
      accept_partial: false,
      description: `Payment for Invoice ${invoice.invoice_number ?? id}`,
      customer: {
        name: invoice.client_name_snapshot,
        email: client?.email ?? undefined,
        contact: client?.phone ?? undefined,
      },
      notify: {
        sms: !!client?.phone,
        email: !!client?.email,
      },
      reminder_enable: true,
      notes: {
        invoice_id: id,
        company_id: profile.company_id,
      },
      callback_url: `${APP_URL}/invoices/${id}`,
      callback_method: "get",
    };

    const auth = Buffer.from(`${settings.razorpay_key_id}:${decrypt(settings.razorpay_key_secret)}`).toString("base64");
    const rzRes = await fetch("https://api.razorpay.com/v1/payment_links", {
      method: "POST",
      headers: {
        "Authorization": `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!rzRes.ok) {
      const err = await rzRes.json().catch(() => ({}));
      return NextResponse.json({ error: (err as { error?: { description?: string } }).error?.description ?? "Razorpay error" }, { status: 500 });
    }

    const rzData = await rzRes.json() as { id: string; short_url: string; status: string };

    // Store on invoice
    await admin
      .from("invoices")
      .update({
        razorpay_payment_link_id: rzData.id,
        razorpay_payment_link_url: rzData.short_url,
        razorpay_payment_link_status: rzData.status,
      })
      .eq("id", id);

    return NextResponse.json({ url: rzData.short_url });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

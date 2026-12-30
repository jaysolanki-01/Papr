import { createHmac, timingSafeEqual } from "crypto";

/**
 * Razorpay signs the raw request body with HMAC-SHA256 and sends it in the
 * `x-razorpay-signature` header (hex). Compare in constant time.
 * An empty secret never verifies, so a missing setting can't let requests through.
 */
export function verifyRazorpaySignature(rawBody: string, signature: string | null | undefined, secret: string | undefined): boolean {
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  let given: Buffer;
  try {
    given = Buffer.from(signature, "hex");
  } catch {
    return false;
  }
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export type InvoiceForPayment = {
  status: string;
  outstanding_paise: number;
  razorpay_payment_link_id: string | null;
};

/**
 * Decide whether a "payment link paid" event may mark an invoice paid.
 * The event must name the same payment link that Papr created for this invoice.
 */
export function paymentLinkDecision(invoice: InvoiceForPayment | null, paymentLinkId: string | undefined):
  { ok: true; amountPaise: number } | { ok: false; reason: string } {
  if (!invoice) return { ok: false, reason: "invoice not found" };
  if (!paymentLinkId || invoice.razorpay_payment_link_id !== paymentLinkId) return { ok: false, reason: "payment link does not belong to this invoice" };
  if (invoice.status === "paid") return { ok: false, reason: "already paid" };
  if (invoice.status === "cancelled") return { ok: false, reason: "invoice is cancelled" };
  if (!(invoice.outstanding_paise > 0)) return { ok: false, reason: "nothing outstanding" };
  return { ok: true, amountPaise: invoice.outstanding_paise };
}

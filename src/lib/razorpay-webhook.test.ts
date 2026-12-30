import { describe, it, expect } from "vitest";
import { createHmac } from "crypto";
import { verifyRazorpaySignature, paymentLinkDecision } from "./razorpay-webhook";

const body = '{"event":"payment_link.paid"}';
const sign = (s: string, b = body) => createHmac("sha256", s).update(b).digest("hex");

describe("verifyRazorpaySignature", () => {
  it("accepts a correct signature", () => expect(verifyRazorpaySignature(body, sign("s3cret"), "s3cret")).toBe(true));
  it("rejects when no secret is configured, even with a matching empty signature", () => {
    expect(verifyRazorpaySignature(body, sign("s3cret"), undefined)).toBe(false);
    expect(verifyRazorpaySignature(body, sign(""), "")).toBe(false);
  });
  it("rejects a missing, wrong, truncated or non-hex signature", () => {
    expect(verifyRazorpaySignature(body, "", "s3cret")).toBe(false);
    expect(verifyRazorpaySignature(body, null, "s3cret")).toBe(false);
    expect(verifyRazorpaySignature(body, sign("other"), "s3cret")).toBe(false);
    expect(verifyRazorpaySignature(body, sign("s3cret").slice(0, 20), "s3cret")).toBe(false);
    expect(verifyRazorpaySignature(body, "zzzz", "s3cret")).toBe(false);
  });
  it("rejects when the body was changed after signing", () => {
    expect(verifyRazorpaySignature(body + " ", sign("s3cret"), "s3cret")).toBe(false);
  });
});

describe("paymentLinkDecision", () => {
  const inv = { status: "sent", outstanding_paise: 50000, razorpay_payment_link_id: "plink_1" };
  it("allows the invoice's own link and pays what is outstanding", () => {
    expect(paymentLinkDecision(inv, "plink_1")).toEqual({ ok: true, amountPaise: 50000 });
  });
  it("refuses another link, no link, unknown invoice", () => {
    expect(paymentLinkDecision(inv, "plink_2").ok).toBe(false);
    expect(paymentLinkDecision(inv, undefined).ok).toBe(false);
    expect(paymentLinkDecision({ ...inv, razorpay_payment_link_id: null }, "plink_1").ok).toBe(false);
    expect(paymentLinkDecision(null, "plink_1").ok).toBe(false);
  });
  it("does not pay twice or pay cancelled / zero-balance invoices", () => {
    expect(paymentLinkDecision({ ...inv, status: "paid" }, "plink_1").ok).toBe(false);
    expect(paymentLinkDecision({ ...inv, status: "cancelled" }, "plink_1").ok).toBe(false);
    expect(paymentLinkDecision({ ...inv, outstanding_paise: 0 }, "plink_1").ok).toBe(false);
  });
});

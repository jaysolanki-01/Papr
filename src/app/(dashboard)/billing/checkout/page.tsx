"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PLANS, PLAN_IDS, formatPaise as fmt, type PlanId } from "@/lib/billing/plans";

const PLAN_DISPLAY = {
  solo: {
    description: "For individuals and freelancers",
    color: "border-border",
  },
  pro: {
    description: "For growing businesses",
    color: "border-primary",
  },
  business: {
    description: "For teams with approval workflows",
    color: "border-border",
  },
};

const INDIAN_STATES = [
  { name: "Andaman and Nicobar Islands", code: "35" },
  { name: "Andhra Pradesh", code: "28" },
  { name: "Arunachal Pradesh", code: "12" },
  { name: "Assam", code: "18" },
  { name: "Bihar", code: "10" },
  { name: "Chandigarh", code: "04" },
  { name: "Chhattisgarh", code: "22" },
  { name: "Dadra and Nagar Haveli and Daman and Diu", code: "26" },
  { name: "Delhi", code: "07" },
  { name: "Goa", code: "30" },
  { name: "Gujarat", code: "24" },
  { name: "Haryana", code: "06" },
  { name: "Himachal Pradesh", code: "02" },
  { name: "Jammu and Kashmir", code: "01" },
  { name: "Jharkhand", code: "20" },
  { name: "Karnataka", code: "29" },
  { name: "Kerala", code: "32" },
  { name: "Ladakh", code: "38" },
  { name: "Lakshadweep", code: "31" },
  { name: "Madhya Pradesh", code: "23" },
  { name: "Maharashtra", code: "27" },
  { name: "Manipur", code: "14" },
  { name: "Meghalaya", code: "17" },
  { name: "Mizoram", code: "15" },
  { name: "Nagaland", code: "13" },
  { name: "Odisha", code: "21" },
  { name: "Puducherry", code: "34" },
  { name: "Punjab", code: "03" },
  { name: "Rajasthan", code: "08" },
  { name: "Sikkim", code: "11" },
  { name: "Tamil Nadu", code: "33" },
  { name: "Telangana", code: "36" },
  { name: "Tripura", code: "16" },
  { name: "Uttar Pradesh", code: "09" },
  { name: "Uttarakhand", code: "05" },
  { name: "West Bengal", code: "19" },
];

export default function CheckoutPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const urlPlan = searchParams.get("plan") as PlanId | null;
  const urlPeriod = searchParams.get("period") as "monthly" | "yearly" | null;

  const [selectedPlan, setSelectedPlan] = useState<PlanId>(
    urlPlan && PLAN_IDS.includes(urlPlan) ? urlPlan : "pro"
  );
  const [period, setPeriod] = useState<"monthly" | "yearly">(
    urlPeriod === "yearly" ? "yearly" : "monthly"
  );

  const [billing, setBilling] = useState({
    name: "",
    address: "",
    state: "",
    stateCode: "",
    gstin: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const plan = PLANS[selectedPlan];
  const basePaise = period === "monthly" ? plan.monthlyPaise : plan.yearlyPaise;
  const isInterstate = billing.stateCode !== "24" && billing.stateCode !== "";
  const gstPaise = Math.round(basePaise * 0.18);
  const totalPaise = basePaise + gstPaise;

  // Load Razorpay script
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    document.body.appendChild(script);
    return () => { document.body.removeChild(script); };
  }, []);

  function handleStateChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const idx = e.target.selectedIndex - 1;
    if (idx < 0) {
      setBilling(b => ({ ...b, state: "", stateCode: "" }));
      return;
    }
    const s = INDIAN_STATES[idx];
    setBilling(b => ({ ...b, state: s.name, stateCode: s.code }));
  }

  async function handlePay() {
    setError("");
    if (!billing.name.trim()) { setError("Billing name is required."); return; }
    if (!billing.address.trim()) { setError("Billing address is required."); return; }
    if (!billing.state) { setError("Please select your state."); return; }

    setLoading(true);
    try {
      const res = await fetch("/api/billing/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: selectedPlan,
          period,
          billingName: billing.name,
          billingAddress: billing.address,
          billingState: billing.state,
          billingStateCode: billing.stateCode,
          billingGstin: billing.gstin || undefined,
        }),
      });

      const data = await res.json() as {
        orderId?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
        companyName?: string;
        email?: string;
        phone?: string | null;
        error?: string;
      };

      if (!res.ok || data.error) {
        setError(data.error ?? "Failed to create order.");
        return;
      }

      // Open Razorpay Checkout
      const rzp = new (window as unknown as { Razorpay: new (opts: RazorpayOptions) => { open(): void } }).Razorpay({
        key: data.keyId!,
        amount: data.amount!,
        currency: data.currency ?? "INR",
        name: "Papr",
        description: `${plan.name} plan — ${period === "monthly" ? "Monthly" : "Annual"}`,
        order_id: data.orderId!,
        prefill: {
          name: billing.name,
          email: data.email,
          contact: data.phone ?? undefined,
        },
        notes: {
          billing_address: billing.address,
          company: data.companyName ?? "",
        },
        theme: { color: "#111827" },
        handler: async (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
          const verifyRes = await fetch("/api/billing/verify-payment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            }),
          });

          const verifyData = await verifyRes.json() as { success?: boolean; invoiceNumber?: string; error?: string };
          if (verifyData.success) {
            router.push(`/billing/success?invoice=${encodeURIComponent(verifyData.invoiceNumber ?? "")}`);
          } else {
            router.push("/billing/failed");
          }
        },
        modal: {
          ondismiss: () => { setLoading(false); },
        },
      });
      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl py-8 px-4 space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Choose a plan</h1>
        <p className="text-muted-foreground text-sm mt-1">One-time payment. No auto-renewal.</p>
      </div>

      {/* Period toggle */}
      <div className="flex items-center gap-3">
        <span className={`text-sm ${period === "monthly" ? "font-medium" : "text-muted-foreground"}`}>Monthly</span>
        <button
          onClick={() => setPeriod(p => p === "monthly" ? "yearly" : "monthly")}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${period === "yearly" ? "bg-primary" : "bg-muted"}`}
        >
          <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${period === "yearly" ? "translate-x-6" : "translate-x-1"}`} />
        </button>
        <span className={`text-sm ${period === "yearly" ? "font-medium" : "text-muted-foreground"}`}>
          Annual <span className="ml-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">Save 2 months</span>
        </span>
      </div>

      {/* Plan cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {PLAN_IDS.map((id) => {
          const p = PLANS[id];
          const isSelected = selectedPlan === id;
          const displayPaise = period === "monthly" ? p.monthlyPaise : p.yearlyPaise;
          return (
            <button
              key={id}
              onClick={() => setSelectedPlan(id)}
              className={`text-left rounded-xl border p-5 transition-all ${
                isSelected
                  ? "border-primary bg-primary/5 ring-2 ring-primary"
                  : `${PLAN_DISPLAY[id].color} bg-card hover:bg-muted/50`
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="font-semibold">{p.name}</h3>
                  <p className="text-xs text-muted-foreground">{PLAN_DISPLAY[id].description}</p>
                </div>
                <div className={`w-4 h-4 rounded-full border-2 mt-0.5 flex-shrink-0 ${isSelected ? "border-primary bg-primary" : "border-muted-foreground/40"}`} />
              </div>
              <p className="text-2xl font-bold">{fmt(displayPaise)}</p>
              <p className="text-xs text-muted-foreground">
                {period === "yearly" ? "per year" : "per month"}
              </p>
              <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                <p>{p.users} user{p.users > 1 ? "s" : ""}</p>
                <p>{p.invoicesPerMonth} invoices/mo</p>
                <p>{p.proposalsPerMonth === null ? "Unlimited proposals" : `${p.proposalsPerMonth} proposals/mo`}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Billing details */}
      <div className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h2 className="font-semibold">Billing details</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">Billing name <span className="text-destructive">*</span></label>
            <input
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="Your name or company name"
              value={billing.name}
              onChange={e => setBilling(b => ({ ...b, name: e.target.value }))}
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">Billing address <span className="text-destructive">*</span></label>
            <textarea
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              rows={2}
              placeholder="Street, City, Pincode"
              value={billing.address}
              onChange={e => setBilling(b => ({ ...b, address: e.target.value }))}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">State <span className="text-destructive">*</span></label>
            <select
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              value={billing.state}
              onChange={handleStateChange}
            >
              <option value="">Select state</option>
              {INDIAN_STATES.map(s => (
                <option key={s.code} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">GSTIN <span className="text-muted-foreground font-normal">(optional)</span></label>
            <input
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="e.g. 24ABCDE1234F1Z5"
              value={billing.gstin}
              onChange={e => setBilling(b => ({ ...b, gstin: e.target.value.toUpperCase() }))}
              maxLength={15}
            />
          </div>
        </div>
      </div>

      {/* Price summary */}
      <div className="rounded-xl border border-border bg-card p-6 space-y-3">
        <h2 className="font-semibold">Summary</h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">{plan.name} ({period === "monthly" ? "Monthly" : "Annual"})</span>
            <span>{fmt(basePaise)}</span>
          </div>
          {billing.stateCode && (
            billing.stateCode === "24" ? (
              <>
                <div className="flex justify-between text-muted-foreground">
                  <span>CGST 9%</span>
                  <span>{fmt(Math.round(gstPaise / 2))}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>SGST 9%</span>
                  <span>{fmt(gstPaise - Math.round(gstPaise / 2))}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-muted-foreground">
                <span>IGST 18%</span>
                <span>{fmt(gstPaise)}</span>
              </div>
            )
          )}
          {!billing.stateCode && (
            <div className="flex justify-between text-muted-foreground">
              <span>GST 18%</span>
              <span>{fmt(gstPaise)}</span>
            </div>
          )}
          <div className="border-t border-border pt-2 flex justify-between font-semibold text-base">
            <span>Total</span>
            <span>{fmt(totalPaise)}</span>
          </div>
        </div>
      </div>

      {error && (
        <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-4 py-3">{error}</p>
      )}

      <button
        onClick={handlePay}
        disabled={loading}
        className="w-full rounded-xl bg-primary text-primary-foreground px-6 py-3 font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {loading ? "Processing…" : `Pay ${fmt(totalPaise)} securely`}
      </button>

      <p className="text-center text-xs text-muted-foreground">
        Payments are secured by Razorpay. This is a one-time payment — no auto-renewal.
      </p>
    </div>
  );
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: { name?: string; email?: string; contact?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
  handler: (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => void;
  modal?: { ondismiss?: () => void };
}

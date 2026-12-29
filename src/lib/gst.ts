import { INDIAN_STATES } from "@/lib/utils/constants";

/** Place of supply is stored as "24-Gujarat". Returns the two-digit state code, or null if it isn't a known state. */
export function placeOfSupplyCode(place: string | null | undefined): string | null {
  const m = /^(\d{2})(?:-|$)/.exec((place ?? "").trim());
  return m && INDIAN_STATES.some((s) => s.code === m[1]) ? m[1] : null;
}

/** "24" -> "24-Gujarat" (the format stored on invoices). */
export function formatPlaceOfSupply(code: string | null | undefined): string | null {
  const s = INDIAN_STATES.find((x) => x.code === code);
  return s ? `${s.code}-${s.name}` : null;
}

export type SupplyDecision =
  | { ok: true; placeCode: string; place: string; isInterstate: boolean }
  | { ok: false; error: string };

/**
 * Decide the tax type for a GST invoice.
 * The place of supply defaults to the client's state and can be changed. Different from the supplier's state = IGST.
 */
export function decideSupply(input: { supplierStateCode: string | null | undefined; clientStateCode: string | null | undefined; placeOfSupply?: string | null }): SupplyDecision {
  if (!input.supplierStateCode) return { ok: false, error: "Your company's state is not set. Add it in Settings → Company before creating GST invoices." };
  const chosen = placeOfSupplyCode(input.placeOfSupply);
  if (input.placeOfSupply && input.placeOfSupply.trim() && !chosen) return { ok: false, error: "Place of supply is not a valid state." };
  const code = chosen ?? input.clientStateCode ?? null;
  if (!code) return { ok: false, error: "The client's state is required for GST invoices. Edit the client and add their state, or choose a place of supply." };
  return { ok: true, placeCode: code, place: formatPlaceOfSupply(code)!, isInterstate: code !== input.supplierStateCode };
}

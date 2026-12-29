import { normalizeGstin } from "./gstin";

export type ClientKeys = { id?: string; client_name?: string | null; email?: string | null; phone?: string | null; alternate_phone?: string | null; gstin?: string | null };
export type DuplicateMatch = { id: string; client_name: string; reasons: ("phone" | "email" | "GSTIN")[] };

/** Last 10 digits, so "+91 99749 58785", "099749 58785" and "9974958785" match. Too-short numbers never match. */
export function normalizePhone(v: string | null | undefined): string | null {
  const d = (v ?? "").replace(/\D+/g, "");
  return d.length >= 7 ? d.slice(-10) : null;
}
const normalizeEmail = (v: string | null | undefined) => ((v ?? "").trim().toLowerCase() || null);

/** Existing clients that share a phone, email or GSTIN with `candidate`. Pass only live (not trashed) clients. */
export function findDuplicateClients(candidate: ClientKeys, existing: ClientKeys[]): DuplicateMatch[] {
  const phones = new Set([normalizePhone(candidate.phone), normalizePhone(candidate.alternate_phone)].filter(Boolean) as string[]);
  const email = normalizeEmail(candidate.email);
  const gstin = normalizeGstin(candidate.gstin) || null;
  const out: DuplicateMatch[] = [];
  for (const c of existing) {
    if (!c.id || c.id === candidate.id) continue;
    const reasons: DuplicateMatch["reasons"] = [];
    const theirPhones = [normalizePhone(c.phone), normalizePhone(c.alternate_phone)];
    if (theirPhones.some((p) => p && phones.has(p))) reasons.push("phone");
    if (email && normalizeEmail(c.email) === email) reasons.push("email");
    if (gstin && normalizeGstin(c.gstin) === gstin) reasons.push("GSTIN");
    if (reasons.length) out.push({ id: c.id, client_name: c.client_name ?? "Unnamed client", reasons });
  }
  return out;
}

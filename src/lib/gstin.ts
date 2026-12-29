/** GSTIN: 2-digit state code + 10-character PAN + entity number + "Z" + checksum character. */
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const normalizeGstin = (v: string | null | undefined) => (v ?? "").replace(/\s+/g, "").toUpperCase();

/** Returns an error message, or null if the client GSTIN is acceptable. An empty GSTIN is allowed. */
export function gstinProblem(clientGstin: string | null | undefined, companyGstin: string | null | undefined): string | null {
  const g = normalizeGstin(clientGstin);
  if (!g) return null;
  if (!GSTIN_REGEX.test(g)) return "Invalid GSTIN format. It should look like 29ABCDE1234F1Z5 (15 characters).";
  if (normalizeGstin(companyGstin) === g) return "Client GSTIN cannot be the same as your company's GSTIN.";
  return null;
}

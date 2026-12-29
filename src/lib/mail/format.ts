const IST = "Asia/Kolkata";

/** Calendar day in India time, as YYYY-MM-DD. */
export function istDay(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Whole calendar days from a to b in India time (b later than a gives a positive number). */
export function istDayDiff(a: Date, b: Date): number {
  const [ay, am, ad] = istDay(a).split("-").map(Number);
  const [by, bm, bd] = istDay(b).split("-").map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

export const formatDateIST = (d: Date) => new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "numeric", month: "long", year: "numeric" }).format(d);
export const formatDateTimeIST = (d: Date) => new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).format(d) + " IST";

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const rupees = (n: number) => "₹" + new Intl.NumberFormat("en-IN").format(n);

/** First word of a name, or null when there is nothing usable. */
export function firstName(full: string | null | undefined): string | null {
  const n = (full ?? "").trim().split(/\s+/)[0] ?? "";
  if (n && /[\p{L}]/u.test(n) && !n.includes("@")) return n.charAt(0).toUpperCase() + n.slice(1);
  return null;
}

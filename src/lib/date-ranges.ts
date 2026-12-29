/** Report date ranges as YYYY-MM-DD strings, built from the given local date (no UTC shifting). */
export type DateRange = { from: string; to: string };

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`; // m is 1-12
const lastDay = (y: number, m: number) => new Date(y, m, 0).getDate(); // m is 1-12

/** From the 1st of the month to today. */
export function thisMonth(now: Date): DateRange {
  return { from: ymd(now.getFullYear(), now.getMonth() + 1, 1), to: ymd(now.getFullYear(), now.getMonth() + 1, now.getDate()) };
}

/** The whole of the previous calendar month. */
export function lastMonth(now: Date): DateRange {
  const y = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  const m = now.getMonth() === 0 ? 12 : now.getMonth();
  return { from: ymd(y, m, 1), to: ymd(y, m, lastDay(y, m)) };
}

/** Indian financial year, 1 April to 31 March, up to today. */
export function financialYear(now: Date): DateRange {
  const startYear = now.getMonth() + 1 >= 4 ? now.getFullYear() : now.getFullYear() - 1;
  return { from: ymd(startYear, 4, 1), to: ymd(now.getFullYear(), now.getMonth() + 1, now.getDate()) };
}

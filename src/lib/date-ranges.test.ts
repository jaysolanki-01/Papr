import { describe, expect, it } from "vitest";
import { financialYear, lastMonth, thisMonth } from "./date-ranges";

const d = (s: string) => { const [y, m, day] = s.split("-").map(Number); return new Date(y, m - 1, day); };

describe("report date ranges", () => {
  it("this month: 1st to today", () => expect(thisMonth(d("2026-12-29"))).toEqual({ from: "2026-12-01", to: "2026-12-29" }));
  it("last month", () => expect(lastMonth(d("2026-12-29"))).toEqual({ from: "2026-11-01", to: "2026-11-30" }));
  it("last month across a year boundary", () => expect(lastMonth(d("2027-01-05"))).toEqual({ from: "2026-12-01", to: "2026-12-31" }));
  it("last month handles February in a leap year", () => {
    expect(lastMonth(d("2028-03-10"))).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(lastMonth(d("2027-03-10"))).toEqual({ from: "2027-02-01", to: "2027-02-28" });
  });
  it("financial year starts 1 April", () => {
    expect(financialYear(d("2026-12-29"))).toEqual({ from: "2026-04-01", to: "2026-12-29" });
    expect(financialYear(d("2026-04-01"))).toEqual({ from: "2026-04-01", to: "2026-04-01" });
  });
  it("January to March belongs to the previous April", () => {
    expect(financialYear(d("2027-02-10"))).toEqual({ from: "2026-04-01", to: "2027-02-10" });
    expect(financialYear(d("2027-03-31"))).toEqual({ from: "2026-04-01", to: "2027-03-31" });
  });
});

import { describe, expect, it } from "vitest";
import { buildPreviews, personas, ALL_TEMPLATES } from "./previews";
import { specFor, renderTemplate } from "./templates";
import { bodyWordCount } from "./layout";
import { dedupeKey, dueLifecycleEmails, type LifecycleFacts } from "./lifecycle";
import { claimEvent, MAX_ATTEMPTS, type EventRow, type EventStore } from "./claim";
import { istDay, istDayDiff, firstName } from "./format";
import { recommendPlan } from "@/lib/plans";

const NOW = new Date("2026-12-30T04:00:00Z"); // 09:30 IST
const day = 86_400_000;

describe("rendering", () => {
  const all = buildPreviews(NOW);
  it("never leaves a raw placeholder or an empty value in any email", () => {
    for (const { email, persona, template } of all) {
      const where = `${persona.id}/${template}`;
      for (const part of [email.subject, email.html, email.text]) {
        expect(part, where).not.toMatch(/\{\{|\}\}|\{[a-z_]+\}|undefined|\bnull\b|NaN|\[object/i);
      }
      expect(email.subject.trim().length, where).toBeGreaterThan(5);
      expect(email.subject, where).not.toMatch(/^,/);
    }
  });
  it("has the logo, the company address and a privacy link, plus a plain-text version", () => {
    for (const { email } of all) {
      expect(email.html).toContain("email-logo.png");
      expect(email.html).toContain("Sarvopaya Private Limited, PNTC, C-1102, Times Of India Press Rd, Vejalpur, Ahmedabad, Gujarat 380015");
      expect(email.html).toContain("https://www.paprnow.in/privacy");
      expect(email.text).toContain("Privacy Policy: https://www.paprnow.in/privacy");
      expect(email.text).not.toMatch(/<[a-z][^>]*>/i);
    }
  });
  it("is signed Sam and under 120 words (footer excluded)", () => {
    for (const p of personas(NOW)) for (const t of ALL_TEMPLATES) {
      const spec = specFor(t, p.ctx, NOW);
      expect(bodyWordCount(spec), `${p.id}/${t}`).toBeLessThanOrEqual(120);
    }
    expect(all[0].email.text).toContain("\nSam\n");
  });
  it("uses the subjects that were asked for", () => {
    const a = personas(NOW)[0].ctx; // Asha
    expect(specFor("welcome", a, NOW).subject).toBe("Asha, your free trial has started");
    expect(specFor("getting_started", a, NOW).subject).toBe("Asha, create your first invoice");
    expect(specFor("trial_ending", a, NOW).subject).toBe("Asha, your trial ends in 2 days");
    expect(specFor("trial_ended", a, NOW).subject).toBe("Asha, your Papr data is safe");
  });
  it("greets by first name, or 'Hi there,' when the name is missing", () => {
    expect(specFor("welcome", personas(NOW)[0].ctx, NOW).greeting).toBe("Hi Asha,");
    const missing = personas(NOW)[3].ctx;
    for (const t of ALL_TEMPLATES) expect(specFor(t, missing, NOW).greeting).toBe("Hi there,");
    expect(specFor("welcome", missing, NOW).subject).toBe("Your free trial has started");
    expect(firstName("   ")).toBeNull();
    expect(firstName("sam@x.com")).toBeNull();
  });
  it("never shows a zero count; suggests the next step instead", () => {
    const empty = personas(NOW)[0].ctx;
    for (const t of ALL_TEMPLATES) expect(JSON.stringify(specFor(t, empty, NOW))).not.toMatch(/\b0 (clients?|invoices?|proposals?)\b/);
    expect(specFor("welcome", empty, NOW).paragraphs.join(" ")).toContain("add your company details");
    expect(specFor("trial_ending", personas(NOW)[1].ctx, NOW).paragraphs.join(" ")).toContain("3 clients, 4 invoices and 2 proposals");
  });
  it("uses a singular noun for one", () => {
    const c = { ...personas(NOW)[1].ctx, counts: { clients: 1, invoices: 1, proposals: 0 } };
    expect(specFor("trial_ending", c, NOW).paragraphs.join(" ")).toContain("1 client and 1 invoice");
  });
  it("escapes HTML in names", () => {
    const c = { ...personas(NOW)[0].ctx, fullName: "<b>Eve</b>", companyName: '"><script>alert(1)</script>' };
    const html = renderTemplate("welcome", c, NOW).html;
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>Eve");
    expect(html).toContain("&lt;script&gt;");
  });
  it("shows a past end date on the trial-ended email and a future one before it", () => {
    const find = (t: string) => all.find((x) => x.persona.id === "new" && x.template === t)!.email.text;
    expect(find("trial_ended")).toContain("Your free trial ended on 29 December 2026");
    expect(find("trial_ending")).toContain("ends on 1 January 2027");
  });
  it("has no doubled words such as 'your your'", () => {
    for (const { email, persona, template } of all) expect(email.text.replace(/\n/g, " "), `${persona.id}/${template}`).not.toMatch(/\b(\w+) \1\b/i);
  });
  it("only the getting-started email carries an unsubscribe link", () => {
    const withLink = all.filter((x) => x.email.unsubscribeUrl).map((x) => x.template);
    expect(new Set(withLink)).toEqual(new Set(["getting_started"]));
  });
  it("recommends a plan from users and usage", () => {
    expect(recommendPlan({ users: 1, invoicesLast30Days: 10, proposalsLast30Days: 2 })?.id).toBe("solo");
    expect(recommendPlan({ users: 2, invoicesLast30Days: 10, proposalsLast30Days: 2 })?.id).toBe("pro");
    expect(recommendPlan({ users: 5, invoicesLast30Days: 300, proposalsLast30Days: 500 })?.id).toBe("business");
    expect(recommendPlan({ users: 20, invoicesLast30Days: 1, proposalsLast30Days: 1 })).toBeNull();
  });
});

describe("India-time days", () => {
  it("rolls the day over at midnight IST, not UTC", () => {
    expect(istDay(new Date("2026-12-29T18:29:00Z"))).toBe("2026-12-29");
    expect(istDay(new Date("2026-12-29T18:31:00Z"))).toBe("2026-12-30");
    expect(istDayDiff(new Date("2026-12-29T18:31:00Z"), new Date("2026-12-30T10:00:00Z"))).toBe(0);
  });
});

describe("which emails are due", () => {
  const company = "c1";
  const start = new Date("2026-12-23T05:00:00Z");
  const trialEnd = new Date(start.getTime() + 30 * day);
  const facts = (daysIn: number, over: Partial<LifecycleFacts> = {}): LifecycleFacts => ({
    now: new Date(start.getTime() + daysIn * day), plan: "trial", createdAt: start, trialEndsAt: trialEnd,
    invoiceCount: 0, gettingStartedUnsubscribed: false, sentKeys: new Set([dedupeKey("welcome", company, trialEnd)]), ...over,
  });
  it("follows the schedule: day 0, 2, 28 and 31", () => {
    expect(dueLifecycleEmails(facts(0, { sentKeys: new Set() }), company)).toEqual(["welcome"]);
    expect(dueLifecycleEmails(facts(1, { sentKeys: new Set() }), company)).toEqual(["welcome"]); // catch-up if the first send failed
    expect(dueLifecycleEmails(facts(1), company)).toEqual([]);
    expect(dueLifecycleEmails(facts(2), company)).toEqual(["getting_started"]);
    expect(dueLifecycleEmails(facts(28), company)).toEqual(["trial_ending"]);
    expect(dueLifecycleEmails(facts(31), company)).toEqual(["trial_ended"]);
  });
  it("skips the getting-started email once an invoice exists, or after unsubscribe", () => {
    expect(dueLifecycleEmails(facts(2, { invoiceCount: 1 }), company)).toEqual([]);
    expect(dueLifecycleEmails(facts(2, { gettingStartedUnsubscribed: true }), company)).toEqual([]);
  });
  it("unsubscribing from tips does not stop trial or security emails", () => {
    expect(dueLifecycleEmails(facts(28, { gettingStartedUnsubscribed: true }), company)).toEqual(["trial_ending"]);
    expect(dueLifecycleEmails(facts(31, { gettingStartedUnsubscribed: true }), company)).toEqual(["trial_ended"]);
  });
  it("stops emails 3 to 5 as soon as the customer pays, including a payment during the trial", () => {
    for (const d of [2, 28, 31]) expect(dueLifecycleEmails(facts(d, { plan: "starter" }), company)).toEqual([]);
    expect(dueLifecycleEmails(facts(28, { plan: "pro" }), company)).toEqual([]);
  });
  it("sends each email once, even if the job runs twice", () => {
    const sent = new Set([dedupeKey("trial_ending", company, trialEnd)]);
    expect(dueLifecycleEmails(facts(28, { sentKeys: sent }), company)).toEqual([]);
  });
  it("catches up a missed day inside a short window but not weeks later", () => {
    expect(dueLifecycleEmails(facts(32), company)).toEqual(["trial_ended"]);
    expect(dueLifecycleEmails(facts(60), company)).toEqual([]);
  });
  it("sends nothing the day the trial ends or for an old company", () => {
    expect(dueLifecycleEmails(facts(30), company)).toEqual([]);
  });
});

function memoryStore(): EventStore & { rows: Map<string, EventRow & { key: string }> } {
  const rows = new Map<string, EventRow & { key: string }>();
  let n = 0;
  return {
    rows,
    async insert(r) {
      await Promise.resolve();
      if (rows.has(r.dedupe_key)) return "duplicate";
      const id = `e${++n}`;
      rows.set(r.dedupe_key, { id, key: r.dedupe_key, status: "pending", attempts: 1, updated_at: new Date().toISOString() });
      return { id };
    },
    async get(k) { return rows.get(k) ?? null; },
    async retake(id, from, updatedAt, attempts) {
      const row = [...rows.values()].find((x) => x.id === id);
      if (!row || row.status !== from || row.updated_at !== updatedAt) return false;
      row.status = "pending"; row.attempts = attempts; row.updated_at = new Date(Date.now() + 1).toISOString();
      return true;
    },
  };
}
const row = { dedupe_key: "welcome:c1:2026-12-30", type: "welcome", company_id: "c1", recipient: "a@b.c" };

describe("sending once", () => {
  it("lets exactly one of two simultaneous jobs send (duplicate job or webhook)", async () => {
    const s = memoryStore();
    const [a, b] = await Promise.all([claimEvent(s, row), claimEvent(s, row)]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
  });
  it("never resends something that was sent", async () => {
    const s = memoryStore();
    await claimEvent(s, row);
    s.rows.get(row.dedupe_key)!.status = "sent";
    expect(await claimEvent(s, row)).toBeNull();
  });
  it("retries a failed email a limited number of times", async () => {
    const s = memoryStore();
    let sends = 0;
    for (let i = 0; i < 6; i++) {
      const c = await claimEvent(s, row);
      if (c) { sends++; s.rows.get(row.dedupe_key)!.status = "failed"; }
    }
    expect(sends).toBe(MAX_ATTEMPTS);
  });
  it("does not retry an email another job is still sending, but recovers one that crashed", async () => {
    const s = memoryStore();
    await claimEvent(s, row);
    expect(await claimEvent(s, row)).toBeNull();
    const later = new Date(Date.now() + 2 * 3600_000);
    expect(await claimEvent(s, row, later)).not.toBeNull();
  });
});

describe("lifecycle schedule follows each company's own trial length", () => {
  const day = 86_400_000;
  const start = new Date("2026-12-23T05:00:00Z");
  const mk = (length: number, daysIn: number): LifecycleFacts => ({
    now: new Date(start.getTime() + daysIn * day), plan: "trial", createdAt: start, trialEndsAt: new Date(start.getTime() + length * day),
    invoiceCount: 0, gettingStartedUnsubscribed: false, sentKeys: new Set(),
  });
  it("7-day trial: welcome day 0, getting started day 2, ending day 5, ended day 8", () => {
    expect(dueLifecycleEmails(mk(7, 0), "c")).toEqual(["welcome"]);
    expect(dueLifecycleEmails(mk(7, 2), "c")).toEqual(["welcome", "getting_started"]);
    expect(dueLifecycleEmails(mk(7, 5), "c")).toEqual(["trial_ending"]);
    expect(dueLifecycleEmails(mk(7, 8), "c")).toEqual(["trial_ended"]);
  });
  it("30-day trial: ending day 28, ended day 31", () => {
    expect(dueLifecycleEmails(mk(30, 28), "c")).toEqual(["trial_ending"]);
    expect(dueLifecycleEmails(mk(30, 31), "c")).toEqual(["trial_ended"]);
  });
});

import { type MailContext, STEPS, renderTemplate, specFor, type TemplateName } from "./templates";
import type { RenderedEmail } from "./layout";

export interface Persona { id: string; label: string; ctx: MailContext; paid?: boolean }
const day = 86_400_000;

/** Made-up people for previews and tests only. Nothing here comes from a real customer. */
export function personas(now: Date): Persona[] {
  const usage = { users: 1, invoicesLast30Days: 0, proposalsLast30Days: 0 };
  return [
    { id: "new", label: "New user, no activity", ctx: { fullName: "Asha Mehta", companyName: "Mehta Design Studio", trialEndsAt: new Date(now.getTime() + 7 * day), counts: { clients: 0, invoices: 0, proposals: 0 }, usage, nextStep: STEPS.details, unsubscribeUrl: "https://app.paprnow.in/api/email/unsubscribe?t=00000000-0000-0000-0000-000000000000" } },
    { id: "active", label: "Active trial user", ctx: { fullName: "Ravi Shah", companyName: "Shah Consulting", trialEndsAt: new Date(now.getTime() + 2 * day), counts: { clients: 3, invoices: 4, proposals: 2 }, usage: { users: 2, invoicesLast30Days: 4, proposalsLast30Days: 2 }, nextStep: null, unsubscribeUrl: "https://app.paprnow.in/api/email/unsubscribe?t=00000000-0000-0000-0000-000000000000" } },
    { id: "paid", label: "Paid user", paid: true, ctx: { fullName: "Neha Patel", companyName: "Patel & Co", trialEndsAt: new Date(now.getTime() - 20 * day), counts: { clients: 14, invoices: 62, proposals: 20 }, usage: { users: 3, invoicesLast30Days: 31, proposalsLast30Days: 8 }, nextStep: null } },
    { id: "noname", label: "Missing names (fallbacks)", ctx: { fullName: null, companyName: "", trialEndsAt: new Date(now.getTime() + 2 * day), counts: { clients: 0, invoices: 0, proposals: 0 }, usage, nextStep: null } },
  ];
}

export const ALL_TEMPLATES: TemplateName[] = ["welcome", "getting_started", "trial_ending", "trial_ended", "password_changed"];

/** Where each email sits in the trial: days from now until the trial ends. */
const TRIAL_END_OFFSET_DAYS: Record<TemplateName, number> = { welcome: 7, getting_started: 5, trial_ending: 2, trial_ended: -1, password_changed: 0 };

export function buildPreviews(now: Date) {
  const out: { persona: Persona; template: TemplateName; email: RenderedEmail; sent: boolean }[] = [];
  for (const persona of personas(now)) {
    for (const template of ALL_TEMPLATES) {
      // Paid users never receive trial emails; they only get security emails.
      const sent = persona.paid ? template === "password_changed" : true;
      const ctx = persona.paid ? persona.ctx : { ...persona.ctx, trialEndsAt: new Date(now.getTime() + TRIAL_END_OFFSET_DAYS[template] * day) };
      out.push({ persona, template, email: renderTemplate(template, ctx, now), sent });
    }
  }
  return out;
}
export { specFor };

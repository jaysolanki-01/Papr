import { type EmailSpec, type RenderedEmail, renderEmail, APP_URL } from "./layout";
import { formatDateIST, formatDateTimeIST, firstName, rupees } from "./format";
import { recommendPlan, type Usage } from "@/lib/plans";

/** Everything a template may use. Every field has a fallback, so no placeholder can reach a customer. */
export interface MailContext {
  fullName?: string | null;
  companyName?: string | null;
  trialEndsAt: Date;
  counts: { clients: number; invoices: number; proposals: number };
  usage: Usage;
  nextStep: NextStep | null;
  unsubscribeUrl?: string;
}
export interface NextStep { label: string; sentence: string; button: string; url: string }

export const STEPS: Record<"details" | "client" | "invoice", NextStep> = {
  details: { label: "add your company details", sentence: "Add your company details so they appear on every invoice.", button: "Add company details", url: `${APP_URL}/settings/company` },
  client: { label: "add your first client", sentence: "Add your first client.", button: "Add a client", url: `${APP_URL}/clients/new` },
  invoice: { label: "create your first invoice", sentence: "Create your first invoice. It takes about two minutes.", button: "Create an invoice", url: `${APP_URL}/invoices/new` },
};

const hi = (c: { fullName?: string | null }) => { const n = firstName(c.fullName); return n ? `Hi ${n},` : "Hi there,"; };
const subj = (c: { fullName?: string | null }, rest: string) => { const n = firstName(c.fullName); return n ? `${n}, ${rest}` : rest.charAt(0).toUpperCase() + rest.slice(1); };
const company = (c: { companyName?: string | null }) => (c.companyName ?? "").trim() || "your business";
const hasCompany = (c: { companyName?: string | null }) => Boolean((c.companyName ?? "").trim());

/** "3 clients and 4 invoices". Only non-zero counts are mentioned; returns null when there is nothing yet. */
export function describeActivity(counts: MailContext["counts"]): string | null {
  const parts: string[] = [];
  if (counts.clients > 0) parts.push(`${counts.clients} ${counts.clients === 1 ? "client" : "clients"}`);
  if (counts.invoices > 0) parts.push(`${counts.invoices} ${counts.invoices === 1 ? "invoice" : "invoices"}`);
  if (counts.proposals > 0) parts.push(`${counts.proposals} ${counts.proposals === 1 ? "proposal" : "proposals"}`);
  if (!parts.length) return null;
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

export function welcomeEmail(c: MailContext): EmailSpec {
  const step = c.nextStep;
  return {
    subject: subj(c, "your 30-day free trial has started"),
    preheader: `Your trial runs until ${formatDateIST(c.trialEndsAt)}.`,
    greeting: hi(c),
    paragraphs: [
      `Welcome to Papr. Your free trial for ${company(c)} runs until ${formatDateIST(c.trialEndsAt)}.`,
      step ? `Your next step: ${step.label}.` : "You have already started, so keep going and send your next invoice.",
    ],
    button: step ? { label: step.button, url: step.url } : { label: "Open Papr", url: `${APP_URL}/dashboard` },
    afterButton: ["Stuck on anything? Just reply to this email. I read every message."],
  };
}

export function gettingStartedEmail(c: MailContext): EmailSpec {
  const step = c.nextStep ?? STEPS.invoice;
  return {
    subject: subj(c, "create your first invoice"),
    preheader: "One small step and you are sending invoices.",
    greeting: hi(c),
    paragraphs: [`${company(c)} is set up on Papr, but there is no invoice yet.`, step.sentence],
    button: { label: step.button, url: step.url },
    afterButton: ["Reply to this email if you need a hand."],
    unsubscribeUrl: c.unsubscribeUrl,
  };
}

export function trialEndingEmail(c: MailContext, now: Date): EmailSpec {
  const activity = describeActivity(c.counts);
  const days = Math.max(1, Math.round((c.trialEndsAt.getTime() - now.getTime()) / 86_400_000));
  return {
    subject: subj(c, "your trial ends in 2 days"),
    preheader: `Your free trial ends on ${formatDateIST(c.trialEndsAt)}.`,
    greeting: hi(c),
    paragraphs: [
      `Your free trial ends on ${formatDateIST(c.trialEndsAt)}${days <= 2 ? ", in 2 days" : ""}.`,
      activity ? `So far you have created ${activity}. All of it stays safe in ${company(c)}.` : "You have not created anything yet, so there is still time to try Papr properly.",
      "To keep using Papr after the trial, choose a plan.",
    ],
    button: { label: "See plans", url: `${APP_URL}/billing` },
    afterButton: ["Not sure which plan fits? Reply to this email and I will help."],
  };
}

export function trialEndedEmail(c: MailContext): EmailSpec {
  const activity = describeActivity(c.counts);
  const plan = recommendPlan(c.usage);
  const fit = plan
    ? `Based on how you use Papr, ${plan.name} (${rupees(plan.monthlyRupees)} a month plus GST) looks like a good fit.`
    : "Your usage is above our standard plans, so reply to this email and we will arrange something that fits.";
  return {
    subject: subj(c, "your Papr data is safe"),
    preheader: `Everything in ${company(c)} is saved.`,
    greeting: hi(c),
    paragraphs: [
      `Your free trial ended on ${formatDateIST(c.trialEndsAt)}.`,
      activity ? `Everything is saved, including ${activity}.` : hasCompany(c) ? `Your ${company(c)} workspace is saved and ready when you are.` : "Your workspace is saved and ready when you are.",
      fit,
    ],
    button: { label: "See plans", url: `${APP_URL}/billing` },
    afterButton: ["Plans do not renew automatically. Questions? Just reply."],
  };
}

export function passwordChangedEmail(c: { fullName?: string | null }, when: Date): EmailSpec {
  return {
    subject: "Your Papr password was changed",
    preheader: "If this was not you, secure your account now.",
    greeting: hi(c),
    paragraphs: [`The password on your Papr account was changed on ${formatDateTimeIST(when)}.`, "If this was you, there is nothing more to do. If it was not, reset your password now and write to support@paprnow.in."],
    button: { label: "Reset my password", url: `${APP_URL}/forgot-password` },
  };
}

export type TemplateName = "welcome" | "getting_started" | "trial_ending" | "trial_ended" | "password_changed";

export function renderTemplate(name: TemplateName, c: MailContext, now: Date): RenderedEmail {
  switch (name) {
    case "welcome": return renderEmail(welcomeEmail(c));
    case "getting_started": return renderEmail(gettingStartedEmail(c));
    case "trial_ending": return renderEmail(trialEndingEmail(c, now));
    case "trial_ended": return renderEmail(trialEndedEmail(c));
    case "password_changed": return renderEmail(passwordChangedEmail(c, now));
  }
}
export const specFor = (name: TemplateName, c: MailContext, now: Date): EmailSpec =>
  name === "welcome" ? welcomeEmail(c) : name === "getting_started" ? gettingStartedEmail(c) : name === "trial_ending" ? trialEndingEmail(c, now) : name === "trial_ended" ? trialEndedEmail(c) : passwordChangedEmail(c, now);

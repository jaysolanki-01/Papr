import { createAdminClient } from "@/lib/supabase/admin";
import { claimEvent, type EventStore } from "./claim";
import { dedupeKey, dueLifecycleEmails, type LifecycleType } from "./lifecycle";
import { sendPaprEmail, paprMailConfigured } from "./papr-mailer";
import { STEPS, renderTemplate, type MailContext, type NextStep } from "./templates";
import { APP_URL } from "./layout";

type Admin = ReturnType<typeof createAdminClient>;

/** Nothing is sent until LIFECYCLE_EMAILS_ENABLED=true. */
export const emailsEnabled = () => process.env.LIFECYCLE_EMAILS_ENABLED === "true";

/** While LIFECYCLE_EMAILS_ONLY_TO is set (comma-separated), only those addresses can receive a lifecycle email. */
export function recipientAllowed(to: string): boolean {
  const only = (process.env.LIFECYCLE_EMAILS_ONLY_TO ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return only.length === 0 || only.includes(to.toLowerCase());
}

export function supabaseEventStore(admin: Admin): EventStore {
  return {
    async insert(row) {
      const { data, error } = await admin.from("email_events").insert({ ...row, status: "pending", attempts: 1 }).select("id").single();
      if (error) { if (error.code === "23505") return "duplicate"; throw new Error(`email_events insert failed: ${error.code}`); }
      return { id: data.id as string };
    },
    async get(key) {
      const { data } = await admin.from("email_events").select("id,status,attempts,updated_at").eq("dedupe_key", key).maybeSingle();
      return (data as never) ?? null;
    },
    async retake(id, from, updatedAt, attempts) {
      const { data } = await admin.from("email_events").update({ status: "pending", attempts, updated_at: new Date().toISOString() }).eq("id", id).eq("status", from).eq("updated_at", updatedAt).select("id");
      return (data?.length ?? 0) === 1;
    },
  };
}

export interface CompanyMail {
  companyId: string;
  ownerEmail: string;
  ctx: MailContext;
  plan: string;
  createdAt: Date;
  invoiceCount: number;
  prefs: { unsubscribed: boolean; token: string };
}

async function preferences(admin: Admin, companyId: string, create: boolean) {
  // A dry run only reads. The row is created the first time an email can really be sent.
  if (create) await admin.from("email_preferences").upsert({ company_id: companyId }, { onConflict: "company_id", ignoreDuplicates: true });
  const { data } = await admin.from("email_preferences").select("getting_started_unsubscribed, unsubscribe_token").eq("company_id", companyId).single();
  return { unsubscribed: Boolean(data?.getting_started_unsubscribed), token: String(data?.unsubscribe_token ?? "") };
}

/** Reads one company's own data. Nothing from any other company is ever queried. */
export async function loadCompanyMail(admin: Admin, companyId: string, createPrefs = true): Promise<CompanyMail | null> {
  const { data: c } = await admin.from("companies").select("id,name,plan,trial_ends_at,created_at,address_line1,city,state").eq("id", companyId).single();
  if (!c) return null;
  const { data: owner } = await admin.from("profiles").select("full_name,email").eq("company_id", companyId).eq("role", "owner").eq("is_active", true).order("created_at").limit(1).maybeSingle();
  if (!owner?.email) return null;

  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const head = { count: "exact" as const, head: true };
  const [clients, invoices, proposals, users, inv30, prop30] = await Promise.all([
    admin.from("clients").select("id", head).eq("company_id", companyId).eq("is_deleted", false),
    admin.from("invoices").select("id", head).eq("company_id", companyId).eq("is_deleted", false).neq("status", "cancelled"),
    admin.from("proposals").select("id", head).eq("company_id", companyId).eq("is_deleted", false),
    admin.from("profiles").select("id", head).eq("company_id", companyId).eq("is_active", true),
    admin.from("invoices").select("id", head).eq("company_id", companyId).eq("is_deleted", false).gte("created_at", since),
    admin.from("proposals").select("id", head).eq("company_id", companyId).eq("is_deleted", false).gte("created_at", since),
  ]);
  const counts = { clients: clients.count ?? 0, invoices: invoices.count ?? 0, proposals: proposals.count ?? 0 };
  const detailsDone = Boolean(c.address_line1 && c.city && c.state);
  const nextStep: NextStep | null = !detailsDone ? STEPS.details : counts.clients === 0 ? STEPS.client : counts.invoices === 0 ? STEPS.invoice : null;
  const prefs = await preferences(admin, companyId, createPrefs);

  return {
    companyId,
    ownerEmail: owner.email,
    plan: c.plan,
    createdAt: new Date(c.created_at),
    invoiceCount: counts.invoices,
    prefs,
    ctx: {
      fullName: owner.full_name,
      companyName: c.name,
      trialEndsAt: new Date(c.trial_ends_at),
      counts,
      usage: { users: users.count ?? 1, invoicesLast30Days: inv30.count ?? 0, proposalsLast30Days: prop30.count ?? 0 },
      nextStep,
      unsubscribeUrl: prefs.token ? `${APP_URL}/api/email/unsubscribe?t=${prefs.token}` : undefined,
    },
  };
}

export type SendOutcome = "sent" | "failed" | "skipped" | "disabled" | "not_allowed" | "not_configured" | "dry_run";

/** Sends one lifecycle email at most once. `dryRun` only reports what would happen and writes nothing. */
export async function sendLifecycleEmail(admin: Admin, type: LifecycleType, mail: CompanyMail, now: Date, dryRun = false): Promise<SendOutcome> {
  if (!emailsEnabled()) return "disabled";
  if (!recipientAllowed(mail.ownerEmail)) return "not_allowed";
  if (dryRun) return "dry_run";
  if (!paprMailConfigured()) return "not_configured";

  const key = dedupeKey(type, mail.companyId, mail.ctx.trialEndsAt);
  const claim = await claimEvent(supabaseEventStore(admin), { dedupe_key: key, type, company_id: mail.companyId, recipient: mail.ownerEmail }, now);
  if (!claim) return "skipped";

  try {
    const email = renderTemplate(type, mail.ctx, now);
    await sendPaprEmail({ to: mail.ownerEmail, subject: email.subject, html: email.html, text: email.text, unsubscribeUrl: type === "getting_started" ? email.unsubscribeUrl : undefined });
    await admin.from("email_events").update({ status: "sent", sent_at: new Date().toISOString(), updated_at: new Date().toISOString(), last_error: null }).eq("id", claim.id);
    return "sent";
  } catch (e) {
    // The error text is kept short and never includes addresses, passwords or links.
    const msg = (e instanceof Error ? e.message : "send failed").replace(/\S+@\S+/g, "[email]").slice(0, 200);
    await admin.from("email_events").update({ status: "failed", last_error: msg, updated_at: new Date().toISOString() }).eq("id", claim.id);
    return "failed";
  }
}

/** Everything the daily job does for one company. */
export async function processCompany(admin: Admin, companyId: string, now: Date, dryRun: boolean) {
  // Switched off: do no database work at all (a dry run may still look, but writes nothing).
  if (!emailsEnabled() && !dryRun) return [] as { type: LifecycleType; outcome: SendOutcome }[];
  const mail = await loadCompanyMail(admin, companyId, !dryRun);
  if (!mail) return [] as { type: LifecycleType; outcome: SendOutcome }[];
  const { data: events } = await admin.from("email_events").select("dedupe_key,status,attempts").eq("company_id", companyId);
  // Failed emails that can still be retried are not counted as "sent", so they are picked up again.
  const sentKeys = new Set((events ?? []).filter((e) => e.status === "sent" || e.status === "skipped" || (e.status === "failed" && e.attempts >= 3)).map((e) => e.dedupe_key as string));
  const due = dueLifecycleEmails({ now, plan: mail.plan, createdAt: mail.createdAt, trialEndsAt: mail.ctx.trialEndsAt, invoiceCount: mail.invoiceCount, gettingStartedUnsubscribed: mail.prefs.unsubscribed, sentKeys }, companyId);
  const out: { type: LifecycleType; outcome: SendOutcome }[] = [];
  for (const type of due) out.push({ type, outcome: await sendLifecycleEmail(admin, type, mail, now, dryRun) });
  return out;
}

/** Security email. Always sent when email is switched on (never affected by the tips opt-out). */
export async function sendPasswordChangedEmail(admin: Admin, p: { userId: string; email: string; fullName?: string | null; companyId?: string | null }, now = new Date()): Promise<SendOutcome> {
  if (!emailsEnabled()) return "disabled";
  if (!recipientAllowed(p.email)) return "not_allowed";
  if (!paprMailConfigured()) return "not_configured";
  const claim = await claimEvent(supabaseEventStore(admin), { dedupe_key: `password_changed:${p.userId}:${now.toISOString().slice(0, 16)}`, type: "password_changed", company_id: p.companyId ?? null, recipient: p.email }, now);
  if (!claim) return "skipped";
  try {
    const email = renderTemplate("password_changed", { fullName: p.fullName, trialEndsAt: now, counts: { clients: 0, invoices: 0, proposals: 0 }, usage: { users: 1, invoicesLast30Days: 0, proposalsLast30Days: 0 }, nextStep: null }, now);
    await sendPaprEmail({ to: p.email, subject: email.subject, html: email.html, text: email.text });
    await admin.from("email_events").update({ status: "sent", sent_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", claim.id);
    return "sent";
  } catch (e) {
    const msg = (e instanceof Error ? e.message : "send failed").replace(/\S+@\S+/g, "[email]").slice(0, 200);
    await admin.from("email_events").update({ status: "failed", last_error: msg, updated_at: new Date().toISOString() }).eq("id", claim.id);
    return "failed";
  }
}

import { istDayDiff } from "./format";

export type LifecycleType = "welcome" | "getting_started" | "trial_ending" | "trial_ended";

export interface LifecycleFacts {
  now: Date;
  plan: string;
  createdAt: Date;
  trialEndsAt: Date;
  invoiceCount: number;
  gettingStartedUnsubscribed: boolean;
  /** dedupe keys of emails already sent (or being sent) for this company */
  sentKeys: ReadonlySet<string>;
}

/** One key per email per trial, so a repeated job or webhook can never send the same email twice. */
export const dedupeKey = (type: LifecycleType, companyId: string, trialEndsAt: Date) => `${type}:${companyId}:${trialEndsAt.toISOString().slice(0, 10)}`;

/**
 * Which trial emails are due now. Days are counted in India time.
 * Trial day 0 is the day the trial started (trialEndsAt minus the trial length). A job that missed a day catches up inside a short window.
 * Paid companies (plan other than "trial") get none of these, which also stops emails the moment someone pays.
 */
export function dueLifecycleEmails(f: LifecycleFacts, companyId: string): LifecycleType[] {
  if (f.plan !== "trial") return [];
  const sinceCreated = istDayDiff(f.createdAt, f.now);
  const untilEnd = istDayDiff(f.now, f.trialEndsAt); // the trial length on day 0, 0 on the end day
  // The trial length is read from each company (end minus creation), so 7-day and 30-day trials both follow the same schedule.
  const trialLength = Math.max(1, istDayDiff(f.createdAt, f.trialEndsAt));
  const sinceStart = trialLength - untilEnd;
  const due: LifecycleType[] = [];
  const unsent = (t: LifecycleType) => !f.sentKeys.has(dedupeKey(t, companyId, f.trialEndsAt));

  if (sinceCreated >= 0 && sinceCreated <= 3 && untilEnd > 0 && unsent("welcome")) due.push("welcome");
  if (sinceStart >= 2 && sinceStart <= 4 && untilEnd > 0 && f.invoiceCount === 0 && !f.gettingStartedUnsubscribed && unsent("getting_started")) due.push("getting_started");
  if (untilEnd >= 1 && untilEnd <= 2 && unsent("trial_ending")) due.push("trial_ending");
  if (untilEnd <= -1 && untilEnd >= -4 && unsent("trial_ended")) due.push("trial_ended");
  return due;
}

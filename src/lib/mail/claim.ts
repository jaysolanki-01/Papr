export const MAX_ATTEMPTS = 3;
const STALE_PENDING_MS = 60 * 60 * 1000;

export interface EventRow { id: string; status: "pending" | "sent" | "failed" | "skipped"; attempts: number; updated_at: string }
/** The few database operations the claim needs, so the logic can be tested without a database. */
export interface EventStore {
  insert(row: { dedupe_key: string; type: string; company_id: string | null; recipient: string }): Promise<{ id: string } | "duplicate">;
  get(dedupeKey: string): Promise<EventRow | null>;
  /** Move an existing row back to pending with attempts+1, only if it is still in `from` state. Returns false if somebody else got there first. */
  retake(id: string, from: EventRow["status"], updatedAt: string, attempts: number): Promise<boolean>;
}

/**
 * Takes the right to send an email. Exactly one caller wins per dedupe key, even when two jobs run at once.
 * A failed email can be retried up to MAX_ATTEMPTS times; a "pending" row left by a crashed job is retried after an hour.
 */
export async function claimEvent(store: EventStore, row: { dedupe_key: string; type: string; company_id: string | null; recipient: string }, now = new Date()): Promise<{ id: string; attempt: number } | null> {
  const ins = await store.insert(row);
  if (ins !== "duplicate") return { id: ins.id, attempt: 1 };
  const ex = await store.get(row.dedupe_key);
  if (!ex || ex.attempts >= MAX_ATTEMPTS) return null;
  const retriable = ex.status === "failed" || (ex.status === "pending" && now.getTime() - new Date(ex.updated_at).getTime() > STALE_PENDING_MS);
  if (!retriable) return null;
  return (await store.retake(ex.id, ex.status, ex.updated_at, ex.attempts + 1)) ? { id: ex.id, attempt: ex.attempts + 1 } : null;
}

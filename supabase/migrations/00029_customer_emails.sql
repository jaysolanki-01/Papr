-- 00029_customer_emails.sql  (REVIEW BEFORE RUNNING. Adds two new tables; nothing existing is changed.)
-- email_events: one row per email Papr sends to a customer. The unique dedupe_key is what guarantees "once per event".
-- email_preferences: per-company opt-out for the optional "getting started" tips (email 3) and its unsubscribe token.
-- Both tables are written only by the server (service role). RLS is on with no policies, so browsers cannot read them.

CREATE TABLE IF NOT EXISTS email_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dedupe_key  TEXT NOT NULL UNIQUE,
  type        TEXT NOT NULL,
  company_id  UUID REFERENCES companies(id) ON DELETE CASCADE,
  recipient   TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'skipped')),
  attempts    INT  NOT NULL DEFAULT 1,
  last_error  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at     TIMESTAMPTZ,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_email_events_company ON email_events (company_id, type);
ALTER TABLE email_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS email_preferences (
  company_id                      UUID PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
  getting_started_unsubscribed    BOOLEAN NOT NULL DEFAULT false,
  unsubscribe_token               UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  updated_at                      TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE email_preferences ENABLE ROW LEVEL SECURITY;

-- last_reminder_at on invoices and proposals
ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS last_reminder_at timestamptz;

ALTER TABLE proposals
  ADD COLUMN IF NOT EXISTS last_reminder_at timestamptz;

-- reminder config on company_settings
ALTER TABLE company_settings
  ADD COLUMN IF NOT EXISTS reminders_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reminder_days_before int NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS reminder_overdue_days int[] NOT NULL DEFAULT '{1,7,14}';

-- Revert trial period to 7 days.
-- Reset trial_ends_at for all companies still on the trial plan.
-- Update the column DEFAULT back to 7 days.

UPDATE companies
SET trial_ends_at = created_at + INTERVAL '7 days'
WHERE plan = 'trial';

ALTER TABLE companies
  ALTER COLUMN trial_ends_at SET DEFAULT (now() + INTERVAL '7 days');

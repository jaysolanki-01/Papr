-- Extend trial period from 7 days to 30 days.
--
-- 1. Reset trial_ends_at for all companies still on the trial plan so each
--    company gets exactly 30 days from its actual created_at, not from when
--    this (or the previous) migration happened to run.
--
-- 2. Update the column DEFAULT so every new signup gets 30 days from now.

UPDATE companies
SET trial_ends_at = created_at + INTERVAL '30 days'
WHERE plan = 'trial';

ALTER TABLE companies
  ALTER COLUMN trial_ends_at SET DEFAULT (now() + INTERVAL '30 days');

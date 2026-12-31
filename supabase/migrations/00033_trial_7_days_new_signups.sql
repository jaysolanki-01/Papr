-- 00033_trial_7_days_new_signups.sql
--
-- New companies get a 7-day free trial again (the public website says 7 days).
-- Changes ONLY the column default, so it applies to companies created from now on.
-- It does NOT touch existing rows: the companies already on a 30-day trial keep their dates.
-- Safe to run twice.
--
-- ROLLBACK:  alter table companies alter column trial_ends_at set default (now() + interval '30 days');

alter table companies
  alter column trial_ends_at set default (now() + interval '7 days');

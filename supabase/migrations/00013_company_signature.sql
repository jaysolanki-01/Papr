-- Add signature URL to companies table
ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS signature_url text;

-- Add access_token to invoices for unauthenticated PDF access (e.g. WhatsApp links)
ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS access_token UUID NOT NULL DEFAULT gen_random_uuid();

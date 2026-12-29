-- Add currency and exchange_rate columns to invoices
ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(12,4) NOT NULL DEFAULT 1.0;

COMMENT ON COLUMN invoices.currency IS 'ISO 4217 currency code, e.g. INR, USD, EUR';
COMMENT ON COLUMN invoices.exchange_rate IS 'INR per 1 unit of currency at time of invoice. 1.0 for INR invoices.';

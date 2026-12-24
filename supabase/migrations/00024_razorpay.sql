-- Razorpay credentials per company
ALTER TABLE company_settings
  ADD COLUMN IF NOT EXISTS razorpay_key_id TEXT,
  ADD COLUMN IF NOT EXISTS razorpay_key_secret TEXT;

-- Payment link tracking on invoices
ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS razorpay_payment_link_id TEXT,
  ADD COLUMN IF NOT EXISTS razorpay_payment_link_url TEXT,
  ADD COLUMN IF NOT EXISTS razorpay_payment_link_status TEXT;

-- Papr subscription billing
-- Keeps existing Razorpay invoice-payment-link code completely untouched.
-- New tables: subscription_payments, subscription_invoices, subscription_invoice_sequences

-- ============================================================
-- 1. Fix plan CHECK constraint (DB had 'starter', UI had 'solo'/'business')
-- ============================================================
ALTER TABLE companies DROP CONSTRAINT IF EXISTS companies_plan_check;
ALTER TABLE companies ADD CONSTRAINT companies_plan_check
  CHECK (plan IN ('trial', 'solo', 'pro', 'business', 'enterprise'));
UPDATE companies SET plan = 'solo' WHERE plan = 'starter';

-- 2. Add billing period + expiry
ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS plan_period     text CHECK (plan_period IN ('monthly', 'yearly')),
  ADD COLUMN IF NOT EXISTS plan_expires_at timestamptz;

-- ============================================================
-- 3. Subscription payments (one row per Razorpay order)
-- ============================================================
CREATE TABLE IF NOT EXISTS subscription_payments (
  id                   uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id           uuid        NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  razorpay_order_id    text        NOT NULL UNIQUE,
  razorpay_payment_id  text        UNIQUE,
  plan                 text        NOT NULL CHECK (plan IN ('solo','pro','business')),
  period               text        NOT NULL CHECK (period IN ('monthly','yearly')),
  base_amount_paise    bigint      NOT NULL,
  gst_amount_paise     bigint      NOT NULL,
  total_amount_paise   bigint      NOT NULL,
  is_interstate        boolean     NOT NULL DEFAULT false,
  status               text        NOT NULL DEFAULT 'created'
                                   CHECK (status IN ('created','captured','failed','refunded')),
  billing_name         text,
  billing_address      text,
  billing_state        text,
  billing_state_code   varchar(2),
  billing_gstin        text,
  activated_at         timestamptz,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sub_payments_company ON subscription_payments(company_id);
CREATE INDEX IF NOT EXISTS idx_sub_payments_order   ON subscription_payments(razorpay_order_id);

-- ============================================================
-- 4. GST invoices (one per captured payment)
-- ============================================================
CREATE TABLE IF NOT EXISTS subscription_invoices (
  id                      uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id              uuid        NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  subscription_payment_id uuid        NOT NULL UNIQUE REFERENCES subscription_payments(id),
  invoice_number          text        NOT NULL UNIQUE,
  base_amount_paise       bigint      NOT NULL,
  cgst_paise              bigint      NOT NULL DEFAULT 0,
  sgst_paise              bigint      NOT NULL DEFAULT 0,
  igst_paise              bigint      NOT NULL DEFAULT 0,
  total_paise             bigint      NOT NULL,
  pdf_storage_path        text,
  created_at              timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sub_invoices_company ON subscription_invoices(company_id);

-- ============================================================
-- 5. Sequential invoice numbering per financial year
-- ============================================================
CREATE TABLE IF NOT EXISTS subscription_invoice_sequences (
  financial_year  text PRIMARY KEY,
  last_number     int  NOT NULL DEFAULT 0
);

-- ============================================================
-- 6. updated_at trigger on subscription_payments
-- ============================================================
CREATE TRIGGER trg_sub_payments_updated_at
  BEFORE UPDATE ON subscription_payments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 7. RLS — companies can only see their own billing rows
-- ============================================================
ALTER TABLE subscription_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_invoices  ENABLE ROW LEVEL SECURITY;

CREATE POLICY sub_payments_company_isolation ON subscription_payments
  USING (company_id = (SELECT company_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY sub_invoices_company_isolation ON subscription_invoices
  USING (company_id = (SELECT company_id FROM profiles WHERE id = auth.uid()));

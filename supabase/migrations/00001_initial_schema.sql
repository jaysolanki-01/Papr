-- Sarvopaya BMS — Initial Database Schema
-- All monetary values stored as bigint (paise: 1 rupee = 100 paise)

-- ============================================================
-- 1. COMPANIES
-- ============================================================
CREATE TABLE companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text,
  phone text,
  website text,
  address_line1 text,
  address_line2 text,
  city text,
  state text,
  state_code varchar(2),
  country text NOT NULL DEFAULT 'India',
  pincode varchar(10),
  cin text,
  gstin text,
  pan text,
  logo_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================
-- 2. PROFILES (linked to auth.users)
-- ============================================================
CREATE TABLE profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'employee', 'accountant')),
  is_active boolean NOT NULL DEFAULT true,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_company ON profiles(company_id);

-- ============================================================
-- 3. COMPANY SETTINGS
-- ============================================================
CREATE TABLE company_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL UNIQUE REFERENCES companies(id) ON DELETE CASCADE,
  invoice_prefix text NOT NULL DEFAULT 'SPL',
  proposal_prefix text NOT NULL DEFAULT 'SAR/PROP',
  financial_year_start_month int NOT NULL DEFAULT 4,
  default_payment_terms text,
  default_invoice_notes text,
  default_proposal_terms text,
  bank_name text,
  bank_account_name text,
  bank_account_number text,
  bank_ifsc text,
  bank_branch text,
  bank_upi_id text,
  authorized_signatory_name text,
  authorized_signatory_title text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================
-- 4. CLIENTS
-- ============================================================
CREATE TABLE clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  client_name text NOT NULL,
  company_name text,
  email text,
  phone text,
  alternate_phone text,
  website text,
  gstin text,
  billing_address text,
  shipping_address text,
  city text,
  state text,
  state_code varchar(2),
  country text NOT NULL DEFAULT 'India',
  pincode varchar(10),
  client_type text CHECK (client_type IN ('individual', 'business')),
  notes text,
  assigned_to uuid REFERENCES profiles(id) ON DELETE SET NULL,
  is_archived boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_clients_company ON clients(company_id);
CREATE INDEX idx_clients_company_archived ON clients(company_id, is_archived);

-- ============================================================
-- 5. SERVICES
-- ============================================================
CREATE TABLE services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text,
  description text,
  billing_unit text NOT NULL DEFAULT 'project',
  default_rate_paise bigint,
  hsn_sac text,
  default_tax_percent numeric(5,2),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_services_company ON services(company_id);
CREATE INDEX idx_services_company_active ON services(company_id, is_active);

-- ============================================================
-- 6. PROPOSALS
-- ============================================================
CREATE TABLE proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  proposal_number text,
  client_id uuid NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  project_title text NOT NULL,
  project_description text,
  proposal_date date NOT NULL,
  expiry_date date,
  scope_of_work text,
  deliverables text,
  timeline text,
  payment_terms text,
  terms_and_conditions text,
  additional_notes text,
  subtotal_paise bigint NOT NULL DEFAULT 0,
  discount_type text CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value numeric(12,2) NOT NULL DEFAULT 0,
  discount_amount_paise bigint NOT NULL DEFAULT 0,
  tax_amount_paise bigint NOT NULL DEFAULT 0,
  total_paise bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','pending_approval','approved','changes_requested','sent','accepted','rejected','expired','cancelled')),
  current_version int NOT NULL DEFAULT 1,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  submitted_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  submitted_at timestamptz,
  approved_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  approved_at timestamptz,
  sent_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  sent_at timestamptz,
  rejection_reason text,
  requested_changes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, proposal_number)
);

CREATE INDEX idx_proposals_company ON proposals(company_id);
CREATE INDEX idx_proposals_company_status ON proposals(company_id, status);
CREATE INDEX idx_proposals_client ON proposals(client_id);

-- ============================================================
-- 7. PROPOSAL ITEMS
-- ============================================================
CREATE TABLE proposal_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id uuid NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  sort_order int NOT NULL,
  service_id uuid REFERENCES services(id) ON DELETE SET NULL,
  service_name text NOT NULL,
  description text,
  quantity numeric(10,2) NOT NULL DEFAULT 1,
  unit text NOT NULL DEFAULT 'unit',
  rate_paise bigint NOT NULL,
  discount_percent numeric(5,2) NOT NULL DEFAULT 0,
  discount_amount_paise bigint NOT NULL DEFAULT 0,
  taxable_amount_paise bigint NOT NULL,
  tax_percent numeric(5,2) NOT NULL DEFAULT 0,
  tax_amount_paise bigint NOT NULL DEFAULT 0,
  total_paise bigint NOT NULL,
  is_optional boolean NOT NULL DEFAULT false,
  phase text,
  hsn_sac text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_proposal_items_proposal ON proposal_items(proposal_id);

-- ============================================================
-- 8. PROPOSAL VERSIONS
-- ============================================================
CREATE TABLE proposal_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id uuid NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  version_number int NOT NULL,
  snapshot jsonb NOT NULL,
  changed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  change_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_proposal_versions_proposal ON proposal_versions(proposal_id);

-- ============================================================
-- 9. PROPOSAL APPROVALS
-- ============================================================
CREATE TABLE proposal_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id uuid NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('submitted', 'approved', 'rejected', 'changes_requested')),
  performed_by uuid NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  comments text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_proposal_approvals_proposal ON proposal_approvals(proposal_id);

-- ============================================================
-- 10. INVOICES
-- ============================================================
CREATE TABLE invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  invoice_number text,
  invoice_date date NOT NULL,
  due_date date,
  client_id uuid NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  proposal_id uuid REFERENCES proposals(id) ON DELETE SET NULL,
  invoice_type text NOT NULL DEFAULT 'standard'
    CHECK (invoice_type IN ('standard', 'advance', 'partial', 'final')),
  is_gst_invoice boolean NOT NULL DEFAULT true,
  client_name_snapshot text NOT NULL,
  client_address_snapshot text,
  client_gstin_snapshot text,
  supplier_gstin text,
  place_of_supply text,
  is_interstate boolean NOT NULL DEFAULT false,
  subtotal_paise bigint NOT NULL DEFAULT 0,
  discount_amount_paise bigint NOT NULL DEFAULT 0,
  taxable_amount_paise bigint NOT NULL DEFAULT 0,
  cgst_amount_paise bigint NOT NULL DEFAULT 0,
  sgst_amount_paise bigint NOT NULL DEFAULT 0,
  igst_amount_paise bigint NOT NULL DEFAULT 0,
  total_tax_paise bigint NOT NULL DEFAULT 0,
  grand_total_paise bigint NOT NULL DEFAULT 0,
  amount_paid_paise bigint NOT NULL DEFAULT 0,
  outstanding_paise bigint NOT NULL DEFAULT 0,
  payment_terms text,
  notes text,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'issued', 'partially_paid', 'paid', 'overdue', 'cancelled')),
  issued_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, invoice_number)
);

CREATE INDEX idx_invoices_company ON invoices(company_id);
CREATE INDEX idx_invoices_company_status ON invoices(company_id, status);
CREATE INDEX idx_invoices_client ON invoices(client_id);
CREATE INDEX idx_invoices_proposal ON invoices(proposal_id);

-- ============================================================
-- 11. INVOICE ITEMS
-- ============================================================
CREATE TABLE invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  sort_order int NOT NULL,
  description text NOT NULL,
  hsn_sac text,
  quantity numeric(10,2) NOT NULL DEFAULT 1,
  unit text NOT NULL DEFAULT 'unit',
  rate_paise bigint NOT NULL,
  discount_percent numeric(5,2) NOT NULL DEFAULT 0,
  discount_amount_paise bigint NOT NULL DEFAULT 0,
  taxable_amount_paise bigint NOT NULL,
  cgst_percent numeric(5,2) NOT NULL DEFAULT 0,
  cgst_amount_paise bigint NOT NULL DEFAULT 0,
  sgst_percent numeric(5,2) NOT NULL DEFAULT 0,
  sgst_amount_paise bigint NOT NULL DEFAULT 0,
  igst_percent numeric(5,2) NOT NULL DEFAULT 0,
  igst_amount_paise bigint NOT NULL DEFAULT 0,
  total_tax_paise bigint NOT NULL DEFAULT 0,
  total_paise bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_invoice_items_invoice ON invoice_items(invoice_id);

-- ============================================================
-- 12. PAYMENTS
-- ============================================================
CREATE TABLE payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
  client_id uuid NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  payment_date date NOT NULL,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  payment_method text NOT NULL
    CHECK (payment_method IN ('upi', 'bank_transfer', 'cash', 'cheque', 'other')),
  transaction_id text,
  bank_reference text,
  notes text,
  recorded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_payments_company ON payments(company_id);
CREATE INDEX idx_payments_invoice ON payments(invoice_id);
CREATE INDEX idx_payments_client ON payments(client_id);

-- ============================================================
-- 13. EXPENSES
-- ============================================================
CREATE TABLE expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  expense_name text NOT NULL,
  category text,
  vendor text,
  expense_date date NOT NULL,
  amount_paise bigint NOT NULL,
  gst_amount_paise bigint NOT NULL DEFAULT 0,
  payment_method text,
  receipt_url text,
  notes text,
  is_archived boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_expenses_company ON expenses(company_id);
CREATE INDEX idx_expenses_company_date ON expenses(company_id, expense_date);

-- ============================================================
-- 14. DOCUMENT SEQUENCES (atomic numbering)
-- ============================================================
CREATE TABLE document_sequences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  document_type text NOT NULL CHECK (document_type IN ('invoice', 'proposal')),
  financial_year text NOT NULL,
  prefix text NOT NULL,
  last_number int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, document_type, financial_year)
);

-- ============================================================
-- 15. ACTIVITY LOGS
-- ============================================================
CREATE TABLE activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_activity_logs_company_created ON activity_logs(company_id, created_at DESC);

-- ============================================================
-- ATOMIC DOCUMENT NUMBER GENERATOR
-- ============================================================
CREATE OR REPLACE FUNCTION generate_document_number(
  p_company_id uuid,
  p_document_type text,
  p_date date
) RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  v_fy text;
  v_prefix text;
  v_next_num int;
  v_year1 int;
  v_year2 int;
BEGIN
  IF EXTRACT(MONTH FROM p_date) >= 4 THEN
    v_year1 := EXTRACT(YEAR FROM p_date)::int % 100;
    v_year2 := (EXTRACT(YEAR FROM p_date)::int + 1) % 100;
  ELSE
    v_year1 := (EXTRACT(YEAR FROM p_date)::int - 1) % 100;
    v_year2 := EXTRACT(YEAR FROM p_date)::int % 100;
  END IF;
  v_fy := LPAD(v_year1::text, 2, '0') || '-' || LPAD(v_year2::text, 2, '0');

  SELECT CASE p_document_type
    WHEN 'invoice' THEN COALESCE(cs.invoice_prefix, 'SPL')
    WHEN 'proposal' THEN COALESCE(cs.proposal_prefix, 'SAR/PROP')
  END INTO v_prefix
  FROM company_settings cs WHERE cs.company_id = p_company_id;

  IF v_prefix IS NULL THEN
    v_prefix := CASE p_document_type WHEN 'invoice' THEN 'SPL' ELSE 'SAR/PROP' END;
  END IF;

  INSERT INTO document_sequences (id, company_id, document_type, financial_year, prefix, last_number)
  VALUES (gen_random_uuid(), p_company_id, p_document_type, v_fy, v_prefix, 1)
  ON CONFLICT (company_id, document_type, financial_year)
  DO UPDATE SET last_number = document_sequences.last_number + 1,
                updated_at = now()
  RETURNING last_number INTO v_next_num;

  RETURN v_prefix || '/' || v_fy || '/' || LPAD(v_next_num::text, 3, '0');
END;
$$;

-- ============================================================
-- UPDATED_AT TRIGGER FUNCTION
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables with updated_at
CREATE TRIGGER trg_companies_updated_at BEFORE UPDATE ON companies FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_company_settings_updated_at BEFORE UPDATE ON company_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_clients_updated_at BEFORE UPDATE ON clients FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_services_updated_at BEFORE UPDATE ON services FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_proposals_updated_at BEFORE UPDATE ON proposals FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_invoices_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_expenses_updated_at BEFORE UPDATE ON expenses FOR EACH ROW EXECUTE FUNCTION update_updated_at();

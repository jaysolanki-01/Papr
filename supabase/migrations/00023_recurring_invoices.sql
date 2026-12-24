CREATE TABLE recurring_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  title text NOT NULL,
  frequency text NOT NULL CHECK (frequency IN ('weekly', 'monthly', 'quarterly', 'yearly')),
  start_date date NOT NULL,
  end_date date,
  next_invoice_date date NOT NULL,
  last_generated_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  invoice_type text NOT NULL DEFAULT 'standard',
  is_gst_invoice boolean NOT NULL DEFAULT true,
  is_interstate boolean NOT NULL DEFAULT false,
  place_of_supply text,
  payment_terms text,
  notes text,
  due_days int NOT NULL DEFAULT 15,
  items jsonb NOT NULL DEFAULT '[]',
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_recurring_invoices_company ON recurring_invoices(company_id);
CREATE INDEX idx_recurring_invoices_active ON recurring_invoices(company_id, is_active);
CREATE INDEX idx_recurring_invoices_next_date ON recurring_invoices(next_invoice_date) WHERE is_active = true;

-- Link generated invoices back to their recurring template
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS recurring_invoice_id uuid REFERENCES recurring_invoices(id) ON DELETE SET NULL;

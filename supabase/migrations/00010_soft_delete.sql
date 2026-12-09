-- Add soft-delete columns to invoices
ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- Add soft-delete columns to proposals
ALTER TABLE proposals
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- Indexes for trash queries
CREATE INDEX IF NOT EXISTS idx_invoices_company_deleted ON invoices(company_id, is_deleted);
CREATE INDEX IF NOT EXISTS idx_proposals_company_deleted ON proposals(company_id, is_deleted);

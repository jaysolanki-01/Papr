-- Add soft-delete columns to clients table
ALTER TABLE clients
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- Index for fast trash queries
CREATE INDEX IF NOT EXISTS clients_is_deleted_company_idx
  ON clients (company_id, is_deleted)
  WHERE is_deleted = true;

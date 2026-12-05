ALTER TABLE proposals
  ADD COLUMN IF NOT EXISTS proposed_solution TEXT,
  ADD COLUMN IF NOT EXISTS pricing_scope_info TEXT,
  ADD COLUMN IF NOT EXISTS assumptions TEXT,
  ADD COLUMN IF NOT EXISTS proposed_schedule TEXT,
  ADD COLUMN IF NOT EXISTS conclusion TEXT;

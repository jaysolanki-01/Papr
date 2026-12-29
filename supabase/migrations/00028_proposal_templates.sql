-- 00028_proposal_templates.sql  (REVIEW BEFORE RUNNING. Adds one new table; nothing existing is changed.)
-- Reusable proposal templates: the text sections and line items of a proposal, saved under a name.

CREATE TABLE IF NOT EXISTS proposal_templates (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name        TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  content     JSONB NOT NULL,
  created_by  UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (company_id, name)
);

CREATE INDEX IF NOT EXISTS idx_proposal_templates_company ON proposal_templates (company_id);

ALTER TABLE proposal_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users see own company templates"
  ON proposal_templates FOR SELECT
  USING (company_id = auth_company_id());

CREATE POLICY "Owner, admin and employees manage templates"
  ON proposal_templates FOR ALL
  USING (company_id = auth_company_id() AND auth_role() IN ('owner', 'admin', 'employee'))
  WITH CHECK (company_id = auth_company_id() AND auth_role() IN ('owner', 'admin', 'employee'));

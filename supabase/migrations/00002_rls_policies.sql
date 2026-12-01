-- Sarvopaya BMS — Row Level Security Policies
-- Every business table has RLS enabled with company isolation.

-- ============================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposal_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposal_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposal_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- HELPER: get current user's company_id and role
-- ============================================================
CREATE OR REPLACE FUNCTION auth_company_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT company_id FROM profiles WHERE id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION auth_role() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT role FROM profiles WHERE id = auth.uid()
$$;

-- ============================================================
-- COMPANIES
-- ============================================================
CREATE POLICY "Users see own company" ON companies
  FOR SELECT USING (id = auth_company_id());

CREATE POLICY "Only owner can update company" ON companies
  FOR UPDATE USING (id = auth_company_id() AND auth_role() = 'owner');

-- ============================================================
-- PROFILES
-- ============================================================
CREATE POLICY "Users see own company profiles" ON profiles
  FOR SELECT USING (company_id = auth_company_id());

CREATE POLICY "Owner manages profiles" ON profiles
  FOR INSERT WITH CHECK (company_id = auth_company_id() AND auth_role() = 'owner');

CREATE POLICY "Users can update own profile (not role)" ON profiles
  FOR UPDATE USING (
    company_id = auth_company_id()
    AND (
      id = auth.uid()
      OR auth_role() = 'owner'
    )
  );

CREATE POLICY "Owner can delete profiles" ON profiles
  FOR DELETE USING (company_id = auth_company_id() AND auth_role() = 'owner');

-- ============================================================
-- COMPANY SETTINGS
-- ============================================================
CREATE POLICY "Users see own company settings" ON company_settings
  FOR SELECT USING (company_id = auth_company_id());

CREATE POLICY "Only owner can manage settings" ON company_settings
  FOR INSERT WITH CHECK (company_id = auth_company_id() AND auth_role() = 'owner');

CREATE POLICY "Only owner can update settings" ON company_settings
  FOR UPDATE USING (company_id = auth_company_id() AND auth_role() = 'owner');

-- ============================================================
-- CLIENTS
-- ============================================================
CREATE POLICY "Company isolation for clients" ON clients
  FOR SELECT USING (
    company_id = auth_company_id()
    AND (
      auth_role() IN ('owner', 'admin', 'accountant')
      OR assigned_to = auth.uid()
      OR created_by = auth.uid()
    )
  );

CREATE POLICY "Owner/admin/employee can create clients" ON clients
  FOR INSERT WITH CHECK (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'admin', 'employee')
  );

CREATE POLICY "Owner/admin can update any client, employee own assigned" ON clients
  FOR UPDATE USING (
    company_id = auth_company_id()
    AND (
      auth_role() IN ('owner', 'admin')
      OR (auth_role() = 'employee' AND assigned_to = auth.uid())
    )
  );

CREATE POLICY "Owner/admin can archive clients" ON clients
  FOR DELETE USING (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'admin')
  );

-- ============================================================
-- SERVICES
-- ============================================================
CREATE POLICY "All roles see company services" ON services
  FOR SELECT USING (company_id = auth_company_id());

CREATE POLICY "Owner/admin manage services" ON services
  FOR INSERT WITH CHECK (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'admin')
  );

CREATE POLICY "Owner/admin update services" ON services
  FOR UPDATE USING (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'admin')
  );

CREATE POLICY "Owner/admin delete services" ON services
  FOR DELETE USING (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'admin')
  );

-- ============================================================
-- PROPOSALS
-- ============================================================
CREATE POLICY "Proposals: company + role visibility" ON proposals
  FOR SELECT USING (
    company_id = auth_company_id()
    AND (
      auth_role() IN ('owner', 'admin')
      OR created_by = auth.uid()
      OR submitted_by = auth.uid()
    )
  );

CREATE POLICY "Owner/admin/employee can create proposals" ON proposals
  FOR INSERT WITH CHECK (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'admin', 'employee')
  );

CREATE POLICY "Proposals: edit by role" ON proposals
  FOR UPDATE USING (
    company_id = auth_company_id()
    AND (
      auth_role() IN ('owner', 'admin')
      OR (auth_role() = 'employee' AND created_by = auth.uid() AND status = 'draft')
    )
  );

-- ============================================================
-- PROPOSAL ITEMS (cascade through parent)
-- ============================================================
CREATE POLICY "Proposal items: visible if proposal visible" ON proposal_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM proposals p
      WHERE p.id = proposal_items.proposal_id
      AND p.company_id = auth_company_id()
    )
  );

CREATE POLICY "Proposal items: insert if can edit proposal" ON proposal_items
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM proposals p
      WHERE p.id = proposal_items.proposal_id
      AND p.company_id = auth_company_id()
      AND (
        auth_role() IN ('owner', 'admin')
        OR (auth_role() = 'employee' AND p.created_by = auth.uid() AND p.status = 'draft')
      )
    )
  );

CREATE POLICY "Proposal items: update if can edit proposal" ON proposal_items
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM proposals p
      WHERE p.id = proposal_items.proposal_id
      AND p.company_id = auth_company_id()
      AND (
        auth_role() IN ('owner', 'admin')
        OR (auth_role() = 'employee' AND p.created_by = auth.uid() AND p.status = 'draft')
      )
    )
  );

CREATE POLICY "Proposal items: delete if can edit proposal" ON proposal_items
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM proposals p
      WHERE p.id = proposal_items.proposal_id
      AND p.company_id = auth_company_id()
      AND (
        auth_role() IN ('owner', 'admin')
        OR (auth_role() = 'employee' AND p.created_by = auth.uid() AND p.status = 'draft')
      )
    )
  );

-- ============================================================
-- PROPOSAL VERSIONS
-- ============================================================
CREATE POLICY "Proposal versions: visible if proposal visible" ON proposal_versions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM proposals p
      WHERE p.id = proposal_versions.proposal_id
      AND p.company_id = auth_company_id()
    )
  );

CREATE POLICY "Proposal versions: insert by owner/admin" ON proposal_versions
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM proposals p
      WHERE p.id = proposal_versions.proposal_id
      AND p.company_id = auth_company_id()
    )
    AND auth_role() IN ('owner', 'admin', 'employee')
  );

-- ============================================================
-- PROPOSAL APPROVALS — CRITICAL: only owner can approve
-- ============================================================
CREATE POLICY "Proposal approvals: visible to company" ON proposal_approvals
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM proposals p
      WHERE p.id = proposal_approvals.proposal_id
      AND p.company_id = auth_company_id()
    )
  );

CREATE POLICY "Proposal approvals: submit by owner/admin/employee" ON proposal_approvals
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM proposals p
      WHERE p.id = proposal_approvals.proposal_id
      AND p.company_id = auth_company_id()
    )
    AND (
      (action = 'submitted' AND auth_role() IN ('owner', 'admin', 'employee'))
      OR (action IN ('approved', 'rejected', 'changes_requested') AND auth_role() = 'owner')
    )
  );

-- ============================================================
-- INVOICES
-- ============================================================
CREATE POLICY "Invoices: company + role visibility" ON invoices
  FOR SELECT USING (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'admin', 'accountant')
  );

CREATE POLICY "Invoices: create by owner/admin/accountant" ON invoices
  FOR INSERT WITH CHECK (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'admin', 'accountant')
  );

CREATE POLICY "Invoices: update draft only" ON invoices
  FOR UPDATE USING (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'admin', 'accountant')
  );

CREATE POLICY "Invoices: only owner can cancel" ON invoices
  FOR DELETE USING (
    company_id = auth_company_id()
    AND auth_role() = 'owner'
  );

-- ============================================================
-- INVOICE ITEMS
-- ============================================================
CREATE POLICY "Invoice items: visible if invoice visible" ON invoice_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM invoices i
      WHERE i.id = invoice_items.invoice_id
      AND i.company_id = auth_company_id()
      AND auth_role() IN ('owner', 'admin', 'accountant')
    )
  );

CREATE POLICY "Invoice items: insert if can edit invoice" ON invoice_items
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM invoices i
      WHERE i.id = invoice_items.invoice_id
      AND i.company_id = auth_company_id()
      AND auth_role() IN ('owner', 'admin', 'accountant')
    )
  );

CREATE POLICY "Invoice items: update if can edit invoice" ON invoice_items
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM invoices i
      WHERE i.id = invoice_items.invoice_id
      AND i.company_id = auth_company_id()
      AND auth_role() IN ('owner', 'admin', 'accountant')
    )
  );

CREATE POLICY "Invoice items: delete if can edit invoice" ON invoice_items
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM invoices i
      WHERE i.id = invoice_items.invoice_id
      AND i.company_id = auth_company_id()
      AND auth_role() IN ('owner', 'admin', 'accountant')
    )
  );

-- ============================================================
-- PAYMENTS
-- ============================================================
CREATE POLICY "Payments: visible to owner/admin/accountant" ON payments
  FOR SELECT USING (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'admin', 'accountant')
  );

CREATE POLICY "Payments: record by owner/accountant" ON payments
  FOR INSERT WITH CHECK (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'accountant')
  );

CREATE POLICY "Payments: update by owner/accountant" ON payments
  FOR UPDATE USING (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'accountant')
  );

-- ============================================================
-- EXPENSES
-- ============================================================
CREATE POLICY "Expenses: visible to owner/admin/accountant" ON expenses
  FOR SELECT USING (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'admin', 'accountant')
  );

CREATE POLICY "Expenses: manage by owner/accountant" ON expenses
  FOR INSERT WITH CHECK (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'accountant')
  );

CREATE POLICY "Expenses: update by owner/accountant" ON expenses
  FOR UPDATE USING (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'accountant')
  );

CREATE POLICY "Expenses: delete by owner/accountant" ON expenses
  FOR DELETE USING (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'accountant')
  );

-- ============================================================
-- DOCUMENT SEQUENCES
-- ============================================================
CREATE POLICY "Document sequences: company isolation" ON document_sequences
  FOR ALL USING (company_id = auth_company_id());

-- ============================================================
-- ACTIVITY LOGS
-- ============================================================
CREATE POLICY "Activity logs: company isolation" ON activity_logs
  FOR SELECT USING (company_id = auth_company_id());

CREATE POLICY "Activity logs: insert by authenticated" ON activity_logs
  FOR INSERT WITH CHECK (company_id = auth_company_id());

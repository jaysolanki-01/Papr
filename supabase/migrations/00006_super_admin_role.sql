-- ============================================================
-- Super Admin Role
-- Allows a single super_admin user to view all companies' data
-- Uses service-role client in app — no RLS changes needed.
-- Only adds the role to the check constraint.
-- ============================================================

-- Allow super_admin as a valid role value
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('owner', 'admin', 'employee', 'accountant', 'super_admin'));

-- Super admin can see all companies (bypasses company isolation)
CREATE POLICY "super_admin sees all companies" ON companies
  FOR SELECT USING (auth_role() = 'super_admin');

CREATE POLICY "super_admin sees all profiles" ON profiles
  FOR SELECT USING (auth_role() = 'super_admin');

CREATE POLICY "super_admin sees all invoices" ON invoices
  FOR SELECT USING (auth_role() = 'super_admin');

CREATE POLICY "super_admin sees all proposals" ON proposals
  FOR SELECT USING (auth_role() = 'super_admin');

CREATE POLICY "super_admin sees all clients" ON clients
  FOR SELECT USING (auth_role() = 'super_admin');

CREATE POLICY "super_admin sees all payments" ON payments
  FOR SELECT USING (auth_role() = 'super_admin');

CREATE POLICY "super_admin sees all expenses" ON expenses
  FOR SELECT USING (auth_role() = 'super_admin');

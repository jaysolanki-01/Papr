-- PostgreSQL RLS is row-level, not column-level.
-- The old "Users see own company settings" policy let any authenticated role
-- (including employees) SELECT the full row, which includes smtp_pass.
--
-- Fix: restrict SELECT to owner and admin only.
-- All server-side reads use createAdminClient() (bypasses RLS), so this change
-- only blocks direct Supabase SDK / REST API calls by non-owner sessions.

DROP POLICY IF EXISTS "Users see own company settings" ON company_settings;

CREATE POLICY "Owner/admin see company settings" ON company_settings
  FOR SELECT USING (
    company_id = auth_company_id()
    AND auth_role() IN ('owner', 'admin', 'super_admin')
  );

-- Keep INSERT / UPDATE restricted to owner only (unchanged from migration 00002)

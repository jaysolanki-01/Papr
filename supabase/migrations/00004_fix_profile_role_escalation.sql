-- Prevent users from self-escalating their own role via direct API calls.
-- The previous UPDATE policy had no WITH CHECK clause, meaning the USING
-- condition controlled which rows could be targeted but not what values
-- could be written. A non-owner could include role:"owner" in a raw PATCH.
--
-- The new WITH CHECK ensures the role column stays unchanged unless the
-- caller is already an owner.

DROP POLICY IF EXISTS "Users can update own profile (not role)" ON profiles;

CREATE POLICY "Users can update own profile (not role)" ON profiles
  FOR UPDATE
  USING (
    company_id = auth_company_id()
    AND (
      id = auth.uid()
      OR auth_role() = 'owner'
    )
  )
  WITH CHECK (
    company_id = auth_company_id()
    AND (
      auth_role() = 'owner'
      OR role = (SELECT role FROM profiles WHERE id = auth.uid())
    )
  );

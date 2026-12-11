-- Fix document number generation so deleting the last document causes
-- the next one to reuse that number rather than skipping it.
--
-- Old behaviour: blindly increment a counter.
-- New behaviour: lock the sequence row, then read MAX(existing numbers)
-- from the actual documents table so deletions are reflected immediately.
-- The row lock serialises concurrent calls, preventing duplicates.

CREATE OR REPLACE FUNCTION generate_document_number(
  p_company_id uuid,
  p_document_type text,
  p_date date
) RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  v_fy        text;
  v_prefix    text;
  v_actual_max int;
  v_next_num  int;
  v_year1     int;
  v_year2     int;
BEGIN
  -- Financial year (April–March)
  IF EXTRACT(MONTH FROM p_date) >= 4 THEN
    v_year1 := EXTRACT(YEAR FROM p_date)::int % 100;
    v_year2 := (EXTRACT(YEAR FROM p_date)::int + 1) % 100;
  ELSE
    v_year1 := (EXTRACT(YEAR FROM p_date)::int - 1) % 100;
    v_year2 := EXTRACT(YEAR FROM p_date)::int % 100;
  END IF;
  v_fy := LPAD(v_year1::text, 2, '0') || '-' || LPAD(v_year2::text, 2, '0');

  -- Prefix from company settings
  SELECT CASE p_document_type
    WHEN 'invoice'  THEN COALESCE(cs.invoice_prefix,  'SPL')
    WHEN 'proposal' THEN COALESCE(cs.proposal_prefix, 'SAR/PROP')
  END INTO v_prefix
  FROM company_settings cs WHERE cs.company_id = p_company_id;

  IF v_prefix IS NULL THEN
    v_prefix := CASE p_document_type WHEN 'invoice' THEN 'SPL' ELSE 'SAR/PROP' END;
  END IF;

  -- Ensure a sequence row exists (no-op if already there)
  INSERT INTO document_sequences (id, company_id, document_type, financial_year, prefix, last_number)
  VALUES (gen_random_uuid(), p_company_id, p_document_type, v_fy, v_prefix, 0)
  ON CONFLICT (company_id, document_type, financial_year) DO NOTHING;

  -- Lock this company/type/FY row for the duration of the call so concurrent
  -- calls serialise and can't both read the same actual max.
  PERFORM last_number
  FROM document_sequences
  WHERE company_id    = p_company_id
    AND document_type = p_document_type
    AND financial_year = v_fy
  FOR UPDATE;

  -- Read the highest serial currently in non-deleted documents.
  -- This naturally handles deletions: if doc #5 was deleted, max is 4,
  -- so the next number is 5 again rather than 6.
  IF p_document_type = 'proposal' THEN
    SELECT COALESCE(MAX((regexp_match(proposal_number, '/(\d+)$'))[1]::int), 0)
    INTO v_actual_max
    FROM proposals
    WHERE company_id     = p_company_id
      AND is_deleted     = FALSE
      AND proposal_number LIKE v_prefix || '/' || v_fy || '/%';
  ELSE
    SELECT COALESCE(MAX((regexp_match(invoice_number, '/(\d+)$'))[1]::int), 0)
    INTO v_actual_max
    FROM invoices
    WHERE company_id    = p_company_id
      AND is_deleted    = FALSE
      AND invoice_number LIKE v_prefix || '/' || v_fy || '/%';
  END IF;

  v_next_num := v_actual_max + 1;

  -- Persist the new counter value
  UPDATE document_sequences
  SET last_number = v_next_num,
      updated_at  = now()
  WHERE company_id    = p_company_id
    AND document_type = p_document_type
    AND financial_year = v_fy;

  RETURN v_prefix || '/' || v_fy || '/' || LPAD(v_next_num::text, 3, '0');
END;
$$;

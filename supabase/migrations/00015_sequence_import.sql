-- Allow importing / overriding document sequence counters (e.g. migrating from manual numbering).
-- Only an admin/owner calls this via the service-role client after requirePermission() on the app side.
CREATE OR REPLACE FUNCTION set_document_sequence(
  p_company_id  uuid,
  p_document_type text,
  p_financial_year text,
  p_last_number int
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_prefix text;
BEGIN
  -- Validate inputs
  IF p_last_number < 0 THEN
    RAISE EXCEPTION 'last_number must be >= 0';
  END IF;
  IF p_document_type NOT IN ('invoice', 'proposal') THEN
    RAISE EXCEPTION 'document_type must be invoice or proposal';
  END IF;

  SELECT CASE p_document_type
    WHEN 'invoice'  THEN COALESCE(cs.invoice_prefix,  'INV')
    WHEN 'proposal' THEN COALESCE(cs.proposal_prefix, 'PROP')
  END INTO v_prefix
  FROM company_settings cs WHERE cs.company_id = p_company_id;

  IF v_prefix IS NULL THEN
    v_prefix := CASE p_document_type WHEN 'invoice' THEN 'INV' ELSE 'PROP' END;
  END IF;

  INSERT INTO document_sequences
    (company_id, document_type, financial_year, prefix, last_number)
  VALUES
    (p_company_id, p_document_type, p_financial_year, v_prefix, p_last_number)
  ON CONFLICT (company_id, document_type, financial_year)
  DO UPDATE SET
    last_number = p_last_number,
    updated_at  = now();
END;
$$;

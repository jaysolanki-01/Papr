-- Audit log triggers for financial tables.
-- Automatically records every INSERT, UPDATE, and DELETE on invoices,
-- payments, and proposals into activity_logs, capturing who performed
-- the action, what changed, and when.

-- ============================================================
-- GENERIC AUDIT TRIGGER FUNCTION
-- ============================================================
CREATE OR REPLACE FUNCTION log_financial_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_company_id uuid;
  v_entity_id  uuid;
  v_action     text;
  v_metadata   jsonb;
BEGIN
  -- Determine action
  v_action := TG_OP; -- 'INSERT', 'UPDATE', or 'DELETE'

  -- Extract company_id and entity id from the affected row
  IF TG_OP = 'DELETE' THEN
    v_company_id := OLD.company_id;
    v_entity_id  := OLD.id;
    v_metadata   := jsonb_build_object('old', to_jsonb(OLD));
  ELSIF TG_OP = 'INSERT' THEN
    v_company_id := NEW.company_id;
    v_entity_id  := NEW.id;
    v_metadata   := jsonb_build_object('new', to_jsonb(NEW));
  ELSE -- UPDATE
    v_company_id := NEW.company_id;
    v_entity_id  := NEW.id;
    v_metadata   := jsonb_build_object(
      'old', to_jsonb(OLD),
      'new', to_jsonb(NEW)
    );
  END IF;

  INSERT INTO public.activity_logs (
    company_id,
    user_id,
    action,
    entity_type,
    entity_id,
    metadata
  ) VALUES (
    v_company_id,
    auth.uid(),
    v_action,
    TG_TABLE_NAME,
    v_entity_id,
    v_metadata
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- ============================================================
-- INVOICES
-- ============================================================
DROP TRIGGER IF EXISTS audit_invoices ON public.invoices;
CREATE TRIGGER audit_invoices
  AFTER INSERT OR UPDATE OR DELETE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION log_financial_change();

-- ============================================================
-- PAYMENTS
-- ============================================================
DROP TRIGGER IF EXISTS audit_payments ON public.payments;
CREATE TRIGGER audit_payments
  AFTER INSERT OR UPDATE OR DELETE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION log_financial_change();

-- ============================================================
-- PROPOSALS
-- ============================================================
DROP TRIGGER IF EXISTS audit_proposals ON public.proposals;
CREATE TRIGGER audit_proposals
  AFTER INSERT OR UPDATE OR DELETE ON public.proposals
  FOR EACH ROW EXECUTE FUNCTION log_financial_change();

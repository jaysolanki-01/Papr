-- 00027_billing_safety.sql  (REVIEW BEFORE RUNNING. Nothing here changes or deletes existing rows.)
--
-- Backstops for rules the app already enforces, so they hold even if code is bypassed:
--   1. A numbered invoice can never be hard-deleted (numbers stay unique and sequential).
--   2. An issued invoice cannot be moved to trash (is_deleted) by an UPDATE.
--   3. A proposal can have only one live invoice.
--
-- Existing data: SPL/26-27/004 (issued, in Trash) is NOT modified; it can still be restored.
-- Before creating index 3 the migration checks for existing duplicates and stops if there are any.

-- 1. no DELETE of invoices that have a number
create or replace function public.prevent_numbered_invoice_delete() returns trigger
language plpgsql as $$
begin
  if old.invoice_number is not null or old.issued_at is not null then
    raise exception 'Numbered invoices cannot be deleted. Cancel the invoice with a reason instead.' using errcode = 'P0001';
  end if;
  return old;
end $$;
drop trigger if exists trg_prevent_numbered_invoice_delete on public.invoices;
create trigger trg_prevent_numbered_invoice_delete before delete on public.invoices
  for each row execute function public.prevent_numbered_invoice_delete();

-- 2. no moving an issued invoice INTO trash (restoring from trash stays allowed)
create or replace function public.prevent_issued_invoice_trash() returns trigger
language plpgsql as $$
begin
  if new.is_deleted is true and old.is_deleted is not true
     and (old.invoice_number is not null or old.issued_at is not null) then
    raise exception 'Issued invoices cannot be moved to trash. Cancel the invoice with a reason instead.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists trg_prevent_issued_invoice_trash on public.invoices;
create trigger trg_prevent_issued_invoice_trash before update of is_deleted on public.invoices
  for each row execute function public.prevent_issued_invoice_trash();

-- 3. one live invoice per proposal (cancelled and trashed invoices do not count)
do $$
begin
  if exists (
    select 1 from public.invoices
    where proposal_id is not null and status <> 'cancelled' and is_deleted = false
    group by proposal_id having count(*) > 1
  ) then
    raise exception 'Duplicate live invoices exist for a proposal. Resolve them before applying this migration.';
  end if;
end $$;
create unique index if not exists invoices_one_live_per_proposal
  on public.invoices (proposal_id)
  where proposal_id is not null and status <> 'cancelled' and is_deleted = false;

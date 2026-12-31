-- 00031_stop_duplicate_workspace.sql
-- Sign-up pages now live in one place and the app's companies.trial_ends_at is the only trial.
-- on_email_verified used to also create a `workspaces` row with its own 7-day trial, which nothing reads.
-- This replaces the function so it keeps recording trial_claims (one claim per email and business domain)
-- and no longer inserts into workspaces. No existing data is changed or deleted.
--
-- Back up the database before running. To undo, re-run the previous function body (it also inserted into
-- workspaces (owner_id, company_name, full_name, phone, trial_eligible, trial_started_at, trial_ends_at)
-- with company = coalesce(nullif(raw_user_meta_data->>'company',''),'My business'), on conflict do nothing).

create or replace function public.on_email_verified()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  eligible boolean := true;
  e text := normalize_email(new.email);
  d text := lower(split_part(new.email, '@', 2));
begin
  if coalesce(new.raw_user_meta_data ->> 'signup_source', '') <> 'papr-website' then return new; end if;
  if new.email_confirmed_at is null then return new; end if;
  if tg_op = 'UPDATE' and old.email_confirmed_at is not null then return new; end if;

  begin
    insert into trial_claims (kind, key, user_id) values ('email', e, new.id);
  exception when unique_violation then eligible := false;
  end;
  if eligible and not exists (select 1 from free_email_domains where domain = d) then
    begin
      insert into trial_claims (kind, key, user_id) values ('domain', d, new.id);
    exception when unique_violation then eligible := false;
    end;
  end if;

  return new;
end $function$;

-- 00034_stop_duplicate_workspace.sql
--
-- Website signups fire on_email_verified when the email is confirmed. It recorded the one-trial-per-email/domain
-- claims AND created a `workspaces` row with its own 7-day trial. The app never uses `workspaces`; it starts the
-- trial itself in companies.trial_ends_at during onboarding. This removes only the duplicate `workspaces` insert.
-- trial_claims is still recorded. Replaces one function; changes and deletes no data. Safe to run twice.
--
-- ROLLBACK: run the "previous version" block at the bottom.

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

  -- (the workspaces insert was removed: the app's companies.trial_ends_at is the only trial)
  return new;
end
$function$;

/* ---- previous version (rollback) ----
create or replace function public.on_email_verified()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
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
  insert into workspaces (owner_id, company_name, full_name, phone, trial_eligible, trial_started_at, trial_ends_at)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'company', ''), 'My business'),
    new.raw_user_meta_data ->> 'full_name',
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    eligible,
    case when eligible then now() end,
    case when eligible then now() + interval '7 days' end
  ) on conflict (owner_id) do nothing;
  return new;
end $function$;
*/

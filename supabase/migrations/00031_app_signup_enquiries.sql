-- Sign-up now happens only in the app (app.paprnow.in). Keep recording each new sign-up as an enquiry for the admin panel,
-- exactly as before for website sign-ups. Changes one function; touches no existing row and no table.
-- The trial / workspaces trigger (on_email_verified) is left alone: the app's own 7-day trial (companies.trial_ends_at) stays the one trial.
create or replace function public.on_user_created()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if coalesce(new.raw_user_meta_data ->> 'signup_source', '') not in ('papr-website', 'papr-app') then return new; end if;
  insert into registration_enquiries (full_name, email, company, phone)
  values (
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'company', new.raw_user_meta_data ->> 'company_name'),
    nullif(new.raw_user_meta_data ->> 'phone', '')
  );
  return new;
end $function$;

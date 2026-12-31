-- 00035_signup_limit_10_per_hour.sql
--
-- Signup rate limit: 10 attempts per network per hour (was 5). Every attempt counts, including ones that fail
-- because the confirmation email could not be sent. Only the number changes; the function is otherwise identical.
-- Changes no data. Safe to run twice.
--
-- ROLLBACK: run it again with "recent >= 5".

create or replace function public.register_signup_attempt(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare recent int;
begin
  delete from signup_attempts where created_at < now() - interval '1 day';
  select count(*) into recent from signup_attempts where ip_hash = p_ip_hash and created_at > now() - interval '1 hour';
  if recent >= 10 then return false; end if;
  insert into signup_attempts (ip_hash) values (p_ip_hash);
  return true;
end
$function$;

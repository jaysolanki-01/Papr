-- Auto-create a profile row when a new user signs up via Supabase Auth.
-- The user must be invited by an owner, so the profile is pre-created
-- before the auth user exists. This trigger links them on first sign-in.
-- For the initial owner, we seed the profile manually.

-- Function: on auth.users insert, check if a profile already exists
-- (pre-created by invite flow). If not, skip — only invited users get profiles.
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.profiles
  SET email = NEW.email,
      updated_at = now()
  WHERE id = NEW.id;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

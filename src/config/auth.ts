/**
 * Sign-in and sign-up are served at app.paprnow.in/login and /signup, but the pages are built and deployed from the
 * website repository (www.paprnow.in). This app forwards those paths to the website (see next.config.ts) and has no
 * sign-in code of its own. Both share one Supabase session cookie on .paprnow.in.
 */
export const SUPPORT_EMAIL = "support@paprnow.in";

/**
 * The sign-in address, with the page the person wanted so they come back to it afterwards.
 * It is a path on this same site. `path` must be a path inside this app; the website validates it again.
 */
export function loginUrl(path?: string | null, reason?: "session" | "inactive"): string {
  const params = new URLSearchParams();
  if (path && path !== "/" && path !== "/dashboard") params.set("next", path);
  if (reason) params.set("reason", reason);
  const qs = params.toString();
  return qs ? `/login?${qs}` : "/login";
}

/**
 * Sign-in lives on the website (www.paprnow.in), which shares one Supabase session cookie with this app.
 * This app never shows its own sign-in or sign-up page.
 */
export const WEBSITE_URL = (process.env.NEXT_PUBLIC_WEBSITE_URL ?? "https://www.paprnow.in").replace(/\/+$/, "");
export const SUPPORT_EMAIL = "support@paprnow.in";

/**
 * The website sign-in address, with the page the person wanted so they come back to it afterwards.
 * `path` must be a path inside this app. It is validated again by the website before it is used.
 */
export function loginUrl(path?: string | null, reason?: "session" | "inactive"): string {
  const url = new URL("/login", WEBSITE_URL);
  if (path && path !== "/" && path !== "/dashboard") url.searchParams.set("next", path);
  if (reason) url.searchParams.set("reason", reason);
  return url.toString();
}

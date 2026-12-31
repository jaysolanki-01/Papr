/**
 * Cookie settings for the Supabase session, shared by www.paprnow.in and app.paprnow.in.
 *
 * Both sites use the same Supabase project, so they use the same cookie name. For the browser to send that cookie
 * to both hosts it has to be set for the parent domain ".paprnow.in". This file decides that, from the request host,
 * at run time. It only ever applies to paprnow.in and its subdomains. Localhost and preview URLs stay host-only,
 * so a mistake in configuration cannot widen the cookie.
 *
 * KEEP IN SYNC with the copy in the app repository (src/lib/auth/cookie-options.ts).
 */
const PRODUCTION_DOMAIN = "paprnow.in";
// Tests only: lets a local end-to-end run use two hostnames. Never set in production.
const TEST_DOMAIN = (process.env.NEXT_PUBLIC_AUTH_TEST_DOMAIN ?? "").trim().toLowerCase() || null;

export type SessionCookieOptions = { path: string; sameSite: "lax"; domain?: string; secure?: boolean };

const bareHost = (host: string | null | undefined) => (host ?? "").trim().toLowerCase().replace(/:\d+$/, "");
const within = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

export function sessionCookieOptions(host: string | null | undefined): SessionCookieOptions {
  const h = bareHost(host);
  if (h && within(h, PRODUCTION_DOMAIN)) return { path: "/", sameSite: "lax", domain: `.${PRODUCTION_DOMAIN}`, secure: true };
  if (h && TEST_DOMAIN && within(h, TEST_DOMAIN)) return { path: "/", sameSite: "lax", domain: `.${TEST_DOMAIN}` };
  return { path: "/", sameSite: "lax" };
}

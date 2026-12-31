import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { loginUrl } from "@/config/auth";
import { sessionCookieOptions } from "@/lib/auth/cookie-options";
import { safeAppPath } from "@/lib/auth/safe-path";

const AUTH_COOKIE = /^sb-.+-auth-token(\.\d+)?$/;

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // The session cookie is shared with www.paprnow.in (see lib/auth/cookie-options.ts)
      cookieOptions: sessionCookieOptions(request.headers.get("x-forwarded-host") ?? request.headers.get("host")),
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // getUser() asks Supabase Auth to validate the token on every request, so an expired, revoked or forged
  // session is never trusted, and it refreshes the cookie when the access token has run out.
  // (getSession() only reads the cookie and must not be used for access decisions.)
  const {
    data: { user: authUser },
    error: authError,
  } = await supabase.auth.getUser();
  // The email must be confirmed. Supabase already refuses unverified sign-ins; this is a second layer.
  const user = authUser?.email_confirmed_at ? authUser : null;

  const path = request.nextUrl.pathname;
  // Sign-in and sign-up pages come from the website repository through rewrites (next.config.ts). They, and the
  // website's assets, must be reachable signed out. The website checks the session itself.
  const isForwardedToWebsite =
    path.startsWith("/site-static/") ||
    ["/login", "/signup", "/verify-email", "/forgot-password", "/reset-password"].some((p) => path === p);
  const isSetupPage = path.startsWith("/setup");

  // Public pages that don't require a session
  const isPublicPage =
    path.startsWith("/approve/") ||
    path.startsWith("/api/cron/") ||
    path.startsWith("/api/email/unsubscribe") ||
    // Clients sign proposals while signed out. The route checks the approval token itself.
    path === "/api/proposals/sign" ||
    // Razorpay calls this signed out. The route verifies the HMAC signature and refuses everything when no secret is set.
    path === "/api/webhooks/razorpay" ||
    path.startsWith("/api/internal/test-email") ||
    // MCP connector + OAuth endpoints — auth handled inside the routes
    path.startsWith("/api/mcp") ||
    path.startsWith("/.well-known/") ||
    // Token-based PDF access for clients (token param verified inside the route)
    ((path.startsWith("/api/proposals/") ||
      path.startsWith("/api/invoices/")) &&
      path.endsWith("/pdf") &&
      request.nextUrl.searchParams.has("token"));

  if (!user && !isSetupPage && !isPublicPage && !isForwardedToWebsite && path !== "/") {
    const hadCookie = request.cookies.getAll().some((c) => AUTH_COOKIE.test(c.name));
    // API callers get a plain 401. People are sent to the website to sign in, and come back to this page afterwards.
    const res = path.startsWith("/api/")
      ? NextResponse.json({ error: "Not signed in" }, { status: 401 })
      : NextResponse.redirect(new URL(loginUrl(safeAppPath(path + request.nextUrl.search), hadCookie ? "session" : undefined), request.nextUrl));
    // keep cookies Supabase just cleared (expired or revoked session) ...
    supabaseResponse.cookies.getAll().forEach((c) => res.cookies.set(c));
    // ... and clear a session Supabase has rejected (expired for good, or revoked). A passing network or
    // server error (5xx / fetch failure) must NOT sign anyone out, so only a definite rejection clears it.
    const rejected = !!authError && authError.name !== "AuthRetryableFetchError" && !(typeof authError.status === "number" && (authError.status >= 500 || authError.status === 0));
    if (hadCookie && rejected) {
      const opts = sessionCookieOptions(request.headers.get("x-forwarded-host") ?? request.headers.get("host"));
      // (written as raw Set-Cookie lines because the cookie jar keeps only one entry per name)
      const expire = (name: string, domain?: string) =>
        res.headers.append("Set-Cookie", `${name}=; Path=/; Max-Age=0; SameSite=Lax${domain ? `; Domain=${domain}` : ""}${opts.secure ? "; Secure" : ""}`);
      request.cookies.getAll().filter((c) => AUTH_COOKIE.test(c.name)).forEach((c) => {
        res.cookies.delete(c.name);
        if (opts.domain) expire(c.name, opts.domain);
      });
    }
    res.headers.set("Cache-Control", "no-store");
    return res;
  }

  if (user && isSetupPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }


  return supabaseResponse;
}

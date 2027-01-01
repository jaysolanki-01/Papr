import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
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

  // getSession() reads the JWT from the cookie — no network round-trip.
  // getUser() would call Supabase Auth on every request, adding 50–200ms per navigation.
  // Real token validation happens inside guard.ts; middleware only needs redirect logic.
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user ?? null;

  // Not listed here on purpose: /onboarding. Signed-in people with no workspace yet are sent there by the guard, so a
  // signed-in visit must be allowed through (listing it sent them back to /dashboard: an endless loop and a blank page).
  const isAuthPage =
    request.nextUrl.pathname.startsWith("/login") ||
    request.nextUrl.pathname.startsWith("/signup") ||
    request.nextUrl.pathname === "/email-verified" ||
    request.nextUrl.pathname.startsWith("/forgot-password") ||
    request.nextUrl.pathname.startsWith("/setup") ||
    request.nextUrl.pathname.startsWith("/auth/callback");

  // Choosing a new password works signed in (the reset link signs you in) and signed out (it then says the link expired)
  const isResetPage = request.nextUrl.pathname.startsWith("/reset-password");

  // Public pages that don't require a session
  const isPublicPage =
    request.nextUrl.pathname.startsWith("/approve/") ||
    request.nextUrl.pathname.startsWith("/api/cron/") ||
    request.nextUrl.pathname.startsWith("/api/email/unsubscribe") ||
    // Clients sign proposals while signed out. The route checks the approval token itself.
    request.nextUrl.pathname === "/api/proposals/sign" ||
    // Razorpay calls this signed out. The route verifies the HMAC signature and refuses everything when no secret is set.
    request.nextUrl.pathname === "/api/webhooks/razorpay" ||
    request.nextUrl.pathname.startsWith("/api/internal/test-email") ||
    // MCP connector + OAuth endpoints — auth handled inside the routes
    request.nextUrl.pathname.startsWith("/api/mcp") ||
    request.nextUrl.pathname.startsWith("/.well-known/") ||
    // Token-based PDF access for clients (token param verified inside the route)
    ((request.nextUrl.pathname.startsWith("/api/proposals/") ||
      request.nextUrl.pathname.startsWith("/api/invoices/")) &&
      request.nextUrl.pathname.endsWith("/pdf") &&
      request.nextUrl.searchParams.has("token"));

  if (!user && !isAuthPage && !isPublicPage && !isResetPage && request.nextUrl.pathname !== "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (user && isAuthPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

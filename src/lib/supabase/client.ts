"use client";

import { createBrowserClient } from "@supabase/ssr";
import { sessionCookieOptions } from "@/lib/auth/cookie-options";

export function createClient() {
  // Same shared session cookie as the server (see lib/auth/cookie-options.ts)
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookieOptions: sessionCookieOptions(window.location.hostname),
  });
}

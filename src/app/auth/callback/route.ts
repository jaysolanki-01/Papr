import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { safeNext } from "@/lib/auth/safe-next";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Landing point for email links (verification and password reset) and for Google, Microsoft and LinkedIn sign-in. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const supabase = await createClient();
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  let userId: string | null = null;
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) userId = data.user?.id ?? null;
  } else if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) userId = data.user?.id ?? null;
  }
  if (!userId) return NextResponse.redirect(`${origin}/login?error=link`);

  // Choosing a new password: straight to the form
  if (next.startsWith("/reset-password")) return NextResponse.redirect(`${origin}${next}`);

  // Clicked "Confirm email address" in the sign-up email: say thank you first, then carry on
  // They log in themselves from there, so end the session the link just created.
  if (type === "signup") {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/email-verified`);
  }

  // Someone with no workspace yet (new sign-up or first social sign-in) sets one up first
  const { data: profile } = await createAdminClient().from("profiles").select("id").eq("id", userId).maybeSingle();
  return NextResponse.redirect(`${origin}${profile ? next : "/onboarding/social"}`);
}

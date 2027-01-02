"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { APP_URL, SUPPORT_EMAIL } from "@/config/auth";
import { safeNext } from "@/lib/auth/safe-next";
import { createClient } from "@/lib/supabase/server";
import { forgotSchema, loginSchema, resetSchema, signUpSchema, type ForgotInput, type LoginInput, type ResetInput, type SignUpInput } from "@/lib/validations/auth";
import { isDisposableEmail } from "@/lib/validations/email-domains";

/**
 * The single Supabase Auth implementation for Papr: sign up, sign in, resend, password reset and social sign-in.
 * Every sign-in and sign-up screen calls these functions and nothing else.
 */
export type AuthResult = { ok: true } | { ok: false; error: string; field?: "email" | "password" | "confirm" | "unverified" };

const VALID_PLANS = ["solo", "pro", "business"] as const;
const VALID_PERIODS = ["monthly", "yearly"] as const;

export interface SignupIntent {
  plan?: string;
  period?: string;
  utm?: Record<string, string>;
}

const GENERIC: AuthResult = { ok: false, error: "Something went wrong. Please try again." };

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return host ? `${proto}://${host}` : APP_URL;
}

async function ipHash() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`${process.env.SIGNUP_HASH_SECRET ?? "papr"}:${ip}`).digest("hex");
}

export async function signUp(input: SignUpInput, intent?: SignupIntent): Promise<AuthResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = { ...parsed.data, email: parsed.data.email.toLowerCase() };

  if (isDisposableEmail(v.email)) return { ok: false, field: "email", error: "Please use a permanent email address. Temporary email services aren’t supported." };

  const supabase = await createClient();
  const { data: allowed, error: rateError } = await supabase.rpc("register_signup_attempt", { p_ip_hash: await ipHash() });
  if (rateError) {
    console.error("[auth] signup rate check failed", { code: rateError.code });
    return GENERIC;
  }
  if (allowed === false) return { ok: false, error: "Too many sign-up attempts from your network. Please try again in an hour." };

  const { error } = await supabase.auth.signUp({
    email: v.email,
    password: v.password,
    options: {
      emailRedirectTo: `${await origin()}/auth/callback?next=/account/onboarding`,
      data: {
        signup_source: "papr-app",
        full_name: v.fullName,
        first_name: v.fullName.trim().split(/\s+/)[0] ?? "",
        company_name: v.company,
        phone: v.phone,
        ...(intent?.plan && (VALID_PLANS as readonly string[]).includes(intent.plan) ? { signup_plan: intent.plan } : {}),
        ...(intent?.period && (VALID_PERIODS as readonly string[]).includes(intent.period) ? { signup_period: intent.period } : {}),
        ...(intent?.utm && Object.keys(intent.utm).length > 0 ? { signup_utm: JSON.stringify(intent.utm) } : {}),
      },
    },
  });
  if (error) {
    if (error.code === "weak_password") return { ok: false, field: "password", error: "That password is too easy to guess. Try a longer, less common one." };
    if (error.code === "over_email_send_rate_limit") return { ok: false, error: "We’ve sent several emails recently. Please wait a few minutes and try again." };
    // Logged for diagnosis: status and code only, never the email address or password.
    console.error("[auth] signUp failed", { status: error.status, code: error.code, name: error.name });
    if (error.status === 500 || error.code === "unexpected_failure") {
      return { ok: false, error: `We couldn’t send your confirmation email just now. Please try again in a few minutes, or write to ${SUPPORT_EMAIL}.` };
    }
    return GENERIC;
  }
  // Supabase answers identically for new and already-registered addresses, so we never reveal which accounts exist.
  return { ok: true };
}

export type OAuthResult = { ok: true; url: string } | { ok: false; error: string };

export type SocialProvider = "google" | "microsoft" | "linkedin";
const PROVIDERS: Record<SocialProvider, { id: string; scopes?: string; label: string }> = {
  google: { id: "google", label: "Google" },
  microsoft: { id: "azure", scopes: "email", label: "Microsoft" },
  linkedin: { id: "linkedin_oidc", label: "LinkedIn" },
};

/** Starts "Continue with Google / Microsoft / LinkedIn". The browser is sent to the provider, then back to /auth/callback. */
export async function signInWithProvider(provider: SocialProvider, next?: string): Promise<OAuthResult> {
  const cfg = PROVIDERS[provider];
  if (!cfg) return { ok: false, error: "Something went wrong. Please try again." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: cfg.id as "google",
    options: {
      redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(safeNext(next))}`,
      scopes: cfg.scopes,
      queryParams: provider === "google" ? { prompt: "select_account" } : undefined,
    },
  });
  if (error || !data.url) return { ok: false, error: "Something went wrong. Please try again." };
  // If the provider is switched off in Supabase, the authorize URL answers 400. Say so instead of sending people to a raw error page.
  try {
    const probe = await fetch(data.url, { redirect: "manual", signal: AbortSignal.timeout(4000) });
    if (probe.status === 400) return { ok: false, error: `${cfg.label} sign-in isn’t switched on yet. Please use your email and password for now.` };
  } catch {
    /* unreachable from the server: let the browser try */
  }
  return { ok: true, url: data.url };
}

export async function resendVerification(email: string): Promise<AuthResult> {
  const parsed = forgotSchema.safeParse({ email });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email: parsed.data.email.toLowerCase(), options: { emailRedirectTo: `${await origin()}/auth/callback?next=/account/onboarding` } });
  if (error?.code === "over_email_send_rate_limit") return { ok: false, error: "Please wait a minute before requesting another email." };
  return error ? GENERIC : { ok: true };
}

export async function login(input: LoginInput, next?: string): Promise<AuthResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email.toLowerCase(), password: parsed.data.password });
  if (error) {
    if (error.code === "email_not_confirmed") return { ok: false, field: "unverified", error: "Please verify your email address first. We can send the link again." };
    return { ok: false, error: "Email or password is incorrect." };
  }
  redirect(safeNext(next));
}

export async function requestPasswordReset(input: ForgotInput): Promise<AuthResult> {
  const parsed = forgotSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email.toLowerCase(), { redirectTo: `${await origin()}/auth/callback?next=/reset-password` });
  if (error?.code === "over_email_send_rate_limit") return { ok: false, error: "Please wait a minute before requesting another email." };
  // Same answer whether or not the address has an account.
  return { ok: true };
}

export async function updatePassword(input: ResetInput): Promise<AuthResult> {
  const parsed = resetSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, error: "This reset link has expired. Request a new one." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return error.code === "weak_password" ? { ok: false, field: "password", error: "That password is too easy to guess. Try a longer, less common one." } : GENERIC;
  // Sign out everywhere, this browser included, so the person logs in again with the new password
  await supabase.auth.signOut({ scope: "global" });
  redirect("/login?reset=done");
}

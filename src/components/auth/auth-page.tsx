"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Circle } from "lucide-react";
import Link from "next/link";
import { login, resendVerification, signUp, type SignupIntent } from "@/lib/auth/actions";
import {
  loginSchema,
  passwordRules,
  signUpSchema,
  type LoginInput,
  type SignUpInput,
} from "@/lib/validations/auth";
import { cn } from "@/lib/utils";
import { TRIAL_DAYS, WEBSITE_URL } from "@/config/auth";
import { AuthShell } from "./auth-shell";
import { SocialButtons } from "./social-buttons";
import { Field, FormError, PasswordInput, Submit, TextInput } from "./ui";

const INTENT_KEY = "papr_signup_intent";
const VALID_PLANS = ["solo", "pro", "business"];
const VALID_PERIODS = ["monthly", "yearly"];
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];

function readIntent(): SignupIntent | null {
  try {
    const raw = sessionStorage.getItem(INTENT_KEY);
    return raw ? (JSON.parse(raw) as SignupIntent) : null;
  } catch { return null; }
}

function saveIntent(intent: SignupIntent) {
  try { sessionStorage.setItem(INTENT_KEY, JSON.stringify(intent)); } catch { /* ignore */ }
}

function billingNextUrl(intent: SignupIntent): string {
  const params = new URLSearchParams();
  if (intent.plan) params.set("plan", intent.plan);
  if (intent.period) params.set("period", intent.period);
  const qs = params.toString();
  return `/billing/checkout${qs ? `?${qs}` : ""}`;
}

export function AuthPage({ defaultTab = "signin" }: { defaultTab?: "signin" | "signup" }) {
  const [tab, setTab] = useState<"signin" | "signup">(defaultTab);
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [intent, setIntent] = useState<SignupIntent | null>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address can only be read in the browser
    if (p.get("reset") === "done") setPasswordChanged(true);
    if (p.get("tab") === "signup") setTab("signup");
    else if (p.get("tab") === "signin") setTab("signin");

    // Read plan/billing/UTM from URL (only on signup page — don't re-save on login page)
    const rawPlan = p.get("plan") ?? "";
    const rawBilling = p.get("billing") ?? "";
    const plan = VALID_PLANS.includes(rawPlan) ? rawPlan : undefined;
    const period = VALID_PERIODS.includes(rawBilling) ? rawBilling : undefined;
    const utm: Record<string, string> = {};
    for (const k of UTM_KEYS) { const v = p.get(k); if (v) utm[k] = v; }

    if (plan || period || Object.keys(utm).length > 0) {
      const fresh: SignupIntent = { ...(plan ? { plan } : {}), ...(period ? { period } : {}), ...(Object.keys(utm).length ? { utm } : {}) };
      saveIntent(fresh);
      setIntent(fresh);
    } else {
      // Restore from previous page load (e.g. user refreshed or came from /login)
      const stored = readIntent();
      if (stored) setIntent(stored);
    }

    // If already logged in and a plan was requested, send them straight to checkout
    if (plan) {
      import("@/lib/supabase/client").then(({ createClient }) => {
        createClient().auth.getUser().then(({ data }) => {
          if (data.user) {
            const stored = readIntent() ?? { plan, period };
            window.location.assign(billingNextUrl(stored));
          }
        });
      });
    }
  }, []);

  // --- Sign-in state ---
  const loginForm = useForm<LoginInput>({ resolver: zodResolver(loginSchema), mode: "onTouched" });
  const [siPending, startSi] = useTransition();
  const [siError, setSiError] = useState<string | null>(null);
  const [siUnverified, setSiUnverified] = useState(false);
  const [siResent, setSiResent] = useState<string | null>(null);
  const attempts = useRef(0);
  const lockedUntil = useRef(0);

  function handleSignIn(v: LoginInput) {
    setSiError(null); setSiUnverified(false); setSiResent(null);
    if (Date.now() < lockedUntil.current) {
      setSiError(`Too many failed attempts. Try again in ${Math.ceil((lockedUntil.current - Date.now()) / 1000)}s.`);
      return;
    }
    startSi(async () => {
      const currentIntent = intent ?? readIntent();
      const next = currentIntent?.plan ? billingNextUrl(currentIntent) : undefined;
      const res = await login(v, next);
      if (res && !res.ok) {
        setSiUnverified(res.field === "unverified");
        if (res.field === "unverified") { setSiError(res.error); return; }
        attempts.current += 1;
        if (attempts.current >= 5) {
          lockedUntil.current = Date.now() + 30 * 1000;
          attempts.current = 0;
          setSiError("Too many failed attempts. Locked for 30s.");
        } else setSiError(res.error);
      }
    });
  }

  // --- Sign-up state ---
  const signupForm = useForm<SignUpInput>({ resolver: zodResolver(signUpSchema), mode: "onTouched" });
  const [suPending, startSu] = useTransition();
  const [suError, setSuError] = useState<string | null>(null);
  const password = useWatch({ control: signupForm.control, name: "password" }) ?? "";

  function handleSignUp(values: SignUpInput) {
    setSuError(null);
    startSu(async () => {
      const currentIntent = intent ?? readIntent();
      const res = await signUp(values, currentIntent ?? undefined);
      if (res.ok) {
        window.location.assign(`/signup/verify?email=${encodeURIComponent(values.email)}`);
        return;
      }
      if (res.field === "email" || res.field === "password") {
        signupForm.setError(res.field, { message: res.error });
      } else {
        setSuError(res.error);
      }
    });
  }

  return (
    <AuthShell>
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight">
          {tab === "signin" ? "Sign in to Papr" : "Start your free trial"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {tab === "signin" ? (
            <>
              New here?{" "}
              <button
                type="button"
                onClick={() => setTab("signup")}
                className="text-white underline underline-offset-4"
              >
                Start your {TRIAL_DAYS}-day free trial
              </button>
              .
            </>
          ) : (
            <>
              Already registered?{" "}
              <button
                type="button"
                onClick={() => setTab("signin")}
                className="text-white underline underline-offset-4"
              >
                Sign in
              </button>
              .
            </>
          )}
        </p>

        <div className="mt-6">
          {/* Tab toggle */}
          <div className="mb-5 flex rounded-lg border border-border p-1">
            <button
              type="button"
              onClick={() => setTab("signin")}
              className={cn(
                "flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                tab === "signin" ? "bg-white/10 text-white" : "text-muted hover:text-white"
              )}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => setTab("signup")}
              className={cn(
                "flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                tab === "signup" ? "bg-white/10 text-white" : "text-muted hover:text-white"
              )}
            >
              Create account
            </button>
          </div>

          {/* OAuth buttons — shared for both tabs */}
          <SocialButtons verb={tab === "signin" ? "Continue with" : "Sign up with"}>
            By continuing you agree to our{" "}
            <a href={`${WEBSITE_URL}/terms`} target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-2">Terms</a>
            {" "}and{" "}
            <a href={`${WEBSITE_URL}/privacy`} target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-2">Privacy Policy</a>
          </SocialButtons>

          {/* Sign-in form */}
          {tab === "signin" && (
            <form
              onSubmit={(e) => loginForm.handleSubmit(handleSignIn)(e)}
              noValidate
              className="space-y-4"
            >
              {passwordChanged && !siError && (
                <p role="status" className="rounded-lg border border-green-500/40 bg-green-500/10 px-3 py-2.5 text-sm">
                  Your password has been changed. Log in again with your new password.
                </p>
              )}
              {siError && <FormError>{siError}</FormError>}
              {siUnverified && (
                <>
                  {siResent && <p role="status" className="text-sm text-muted">{siResent}</p>}
                  <button
                    type="button"
                    className="text-sm underline underline-offset-4"
                    onClick={() =>
                      startSi(async () => {
                        const r = await resendVerification(loginForm.getValues("email"));
                        setSiResent(r.ok ? "Verification email sent. Check your inbox." : r.error);
                      })
                    }
                  >
                    Resend verification email
                  </button>
                </>
              )}
              <Field id="si-email" label="Email" error={loginForm.formState.errors.email?.message}>
                <TextInput
                  id="si-email"
                  type="email"
                  autoComplete="username"
                  invalid={!!loginForm.formState.errors.email}
                  {...loginForm.register("email")}
                />
              </Field>
              <Field id="si-password" label="Password" error={loginForm.formState.errors.password?.message}>
                <PasswordInput
                  id="si-password"
                  autoComplete="current-password"
                  invalid={!!loginForm.formState.errors.password}
                  {...loginForm.register("password")}
                />
              </Field>
              <div className="text-right text-sm">
                <Link
                  href="/forgot-password"
                  className="inline-block py-3 text-muted underline-offset-4 hover:text-white hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Submit pending={siPending}>Sign in</Submit>
            </form>
          )}

          {/* Sign-up form */}
          {tab === "signup" && (
            <form
              onSubmit={(e) => signupForm.handleSubmit(handleSignUp)(e)}
              noValidate
              className="space-y-4"
            >
              {suError && <FormError>{suError}</FormError>}
              <Field id="su-name" label="Full name" error={signupForm.formState.errors.fullName?.message}>
                <TextInput
                  id="su-name"
                  autoComplete="name"
                  invalid={!!signupForm.formState.errors.fullName}
                  {...signupForm.register("fullName")}
                />
              </Field>
              <Field id="su-company" label="Company / business name" error={signupForm.formState.errors.company?.message}>
                <TextInput
                  id="su-company"
                  autoComplete="organization"
                  invalid={!!signupForm.formState.errors.company}
                  {...signupForm.register("company")}
                />
              </Field>
              <Field id="su-email" label="Work email" error={signupForm.formState.errors.email?.message}>
                <TextInput
                  id="su-email"
                  type="email"
                  autoComplete="email"
                  invalid={!!signupForm.formState.errors.email}
                  {...signupForm.register("email")}
                />
              </Field>
              <Field id="su-password" label="Password" error={signupForm.formState.errors.password?.message}>
                <PasswordInput
                  id="su-password"
                  autoComplete="new-password"
                  invalid={!!signupForm.formState.errors.password}
                  aria-describedby="su-password-rules"
                  {...signupForm.register("password")}
                />
                <ul
                  id="su-password-rules"
                  className="mt-2 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2"
                  aria-label="Password requirements"
                >
                  {passwordRules.map((r) => {
                    const ok = r.test(password);
                    return (
                      <li key={r.id} className={cn("flex items-center gap-1.5", ok ? "text-white" : "text-muted")}>
                        {ok ? (
                          <Check size={13} className="text-accent" aria-hidden />
                        ) : (
                          <Circle size={13} aria-hidden />
                        )}
                        {r.label}
                        <span className="sr-only">{ok ? " (met)" : " (not met)"}</span>
                      </li>
                    );
                  })}
                </ul>
              </Field>
              <Field
                id="su-phone"
                label="Phone (optional)"
                error={signupForm.formState.errors.phone?.message}
              >
                <TextInput
                  id="su-phone"
                  type="tel"
                  autoComplete="tel"
                  invalid={!!signupForm.formState.errors.phone}
                  {...signupForm.register("phone")}
                />
              </Field>
              <div className="flex items-start gap-2">
                <input
                  type="checkbox"
                  id="su-terms"
                  className="mt-0.5 accent-accent"
                  {...signupForm.register("acceptTerms")}
                />
                <label htmlFor="su-terms" className="text-xs leading-relaxed text-muted">
                  I agree to the{" "}
                  <a href={`${WEBSITE_URL}/terms`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-white">
                    Terms
                  </a>{" "}
                  and{" "}
                  <a href={`${WEBSITE_URL}/privacy`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-white">
                    Privacy Policy
                  </a>
                  .
                </label>
              </div>
              {signupForm.formState.errors.acceptTerms && (
                <FormError>{signupForm.formState.errors.acceptTerms.message}</FormError>
              )}
              {intent?.plan && (
                <p className="text-center text-xs rounded-md border border-accent/30 bg-accent/10 px-3 py-2 text-accent">
                  You selected <strong className="capitalize">{intent.plan}</strong>{intent.period ? ` (${intent.period})` : ""} — we&apos;ll preselect it on the billing page after your trial.
                </p>
              )}
              {!intent?.plan && (
                <p className="text-center text-xs text-muted">
                  Your {TRIAL_DAYS}-day free trial starts when you verify your email. No credit card required.
                </p>
              )}
              <Submit pending={suPending}>Create account &amp; start trial</Submit>
            </form>
          )}
        </div>
      </div>
    </AuthShell>
  );
}

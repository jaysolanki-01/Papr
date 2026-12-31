"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Eye, EyeOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

function friendlySignInError(msg: string): string {
  if (msg.includes("Invalid login credentials")) return "Incorrect email or password.";
  if (msg.includes("Email not confirmed")) return "Please verify your email before signing in.";
  if (msg.includes("too many requests") || msg.includes("rate limit")) return "Too many attempts. Please wait a moment and try again.";
  if (msg.includes("network") || msg.includes("fetch")) return "Network error — please check your connection.";
  return msg;
}

function friendlySignUpError(msg: string): string {
  if (msg.includes("already registered") || msg.includes("already exists")) return "An account with this email already exists. Try signing in instead.";
  if (msg.includes("password")) return "Password must be at least 8 characters.";
  if (msg.includes("valid email")) return "Please enter a valid email address.";
  if (msg.includes("rate limit") || msg.includes("too many")) return "Too many requests — please wait a moment and try again.";
  return msg;
}

const GoogleIcon = () => (
  <svg className="h-4 w-4" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>
);

const MicrosoftIcon = () => (
  <svg className="h-4 w-4" viewBox="0 0 23 23">
    <path fill="#f25022" d="M0 0h11v11H0z"/>
    <path fill="#00a4ef" d="M12 0h11v11H12z"/>
    <path fill="#7fba00" d="M0 12h11v11H0z"/>
    <path fill="#ffb900" d="M12 12h11v11H12z"/>
  </svg>
);

const LinkedInIcon = () => (
  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="#0A66C2">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
  </svg>
);

interface AuthPageProps {
  defaultTab?: "signin" | "signup";
}

export function AuthPage({ defaultTab = "signin" }: AuthPageProps) {
  const [tab, setTab] = useState<"signin" | "signup">(defaultTab);
  const [verifyEmail, setVerifyEmail] = useState<string | null>(null);

  // sign-in state
  const [siEmail, setSiEmail] = useState("");
  const [siPassword, setSiPassword] = useState("");
  const [siShowPw, setSiShowPw] = useState(false);
  const [siError, setSiError] = useState<string | null>(null);
  const [siLoading, setSiLoading] = useState(false);
  const attemptsRef = useRef(0);
  const lockedUntilRef = useRef<number>(0);

  // sign-up state
  const [suFullName, setSuFullName] = useState("");
  const [suCompany, setSuCompany] = useState("");
  const [suEmail, setSuEmail] = useState("");
  const [suPassword, setSuPassword] = useState("");
  const [suShowPw, setSuShowPw] = useState(false);
  const [suError, setSuError] = useState<string | null>(null);
  const [suLoading, setSuLoading] = useState(false);

  const [oauthLoading, setOauthLoading] = useState<"google" | "microsoft" | "linkedin" | null>(null);
  const router = useRouter();

  const anyLoading = siLoading || suLoading || !!oauthLoading;

  async function handleOAuth(provider: "google" | "azure" | "linkedin_oidc") {
    const label = provider === "azure" ? "microsoft" : provider === "linkedin_oidc" ? "linkedin" : "google";
    setOauthLoading(label);
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setSiError(null);

    const now = Date.now();
    if (now < lockedUntilRef.current) {
      const secs = Math.ceil((lockedUntilRef.current - now) / 1000);
      setSiError(`Too many failed attempts. Try again in ${secs}s.`);
      return;
    }

    setSiLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email: siEmail, password: siPassword });

    if (error) {
      attemptsRef.current += 1;
      if (attemptsRef.current >= MAX_ATTEMPTS) {
        lockedUntilRef.current = Date.now() + LOCKOUT_SECONDS * 1000;
        attemptsRef.current = 0;
        setSiError(`Too many failed attempts. Locked for ${LOCKOUT_SECONDS}s.`);
      } else {
        setSiError(friendlySignInError(error.message));
      }
      setSiLoading(false);
      return;
    }

    attemptsRef.current = 0;
    router.push("/dashboard");
    router.refresh();
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setSuError(null);

    if (suPassword.length < 8) {
      setSuError("Password must be at least 8 characters.");
      return;
    }

    setSuLoading(true);
    const supabase = createClient();

    const { data, error } = await supabase.auth.signUp({
      email: suEmail,
      password: suPassword,
      options: {
        data: {
          full_name: suFullName,
          first_name: suFullName.trim().split(/\s+/)[0] ?? "",
          company_name: suCompany,
        },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
      },
    });

    if (error) {
      setSuError(friendlySignUpError(error.message));
      setSuLoading(false);
      return;
    }

    if (data.user && data.user.identities?.length === 0) {
      setSuError("An account with this email already exists. Try signing in instead.");
      setSuLoading(false);
      return;
    }

    setSuLoading(false);
    setVerifyEmail(suEmail);
  }

  if (verifyEmail) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-sm space-y-6 text-center">
          <Image src="/logo-icon.png" alt="Papr" width={40} height={40} className="rounded-xl mx-auto" />
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold">Check your email</h1>
            <p className="text-sm text-muted-foreground">
              We sent a confirmation link to <strong className="text-foreground">{verifyEmail}</strong>.
              Click it to activate your account and start your 30-day free trial.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
            Didn&apos;t receive it? Check your spam folder or{" "}
            <button
              className="font-medium text-primary hover:underline"
              onClick={() => { setVerifyEmail(null); setTab("signup"); }}
            >
              try a different email
            </button>.
          </div>
          <button
            className="block w-full text-sm text-muted-foreground hover:text-foreground transition-colors"
            onClick={() => { setVerifyEmail(null); setTab("signin"); }}
          >
            Already verified? Sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-6">
        {/* Logo */}
        <div className="flex flex-col items-center gap-2">
          <Image src="/logo-icon.png" alt="Papr" width={40} height={40} className="rounded-xl" />
          <h1 className="text-2xl font-semibold tracking-tight">
            {tab === "signin" ? "Sign in to Papr" : "Start your free trial"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {tab === "signin" ? "Welcome back — enter your details below" : "30 days free — no card required"}
          </p>
        </div>

        {/* Tab toggle */}
        <div className="flex rounded-lg border border-border bg-muted/40 p-1">
          <button
            type="button"
            onClick={() => setTab("signin")}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === "signin"
                ? "bg-background shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setTab("signup")}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === "signup"
                ? "bg-background shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Create account
          </button>
        </div>

        {/* OAuth buttons — shared */}
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" disabled={anyLoading} onClick={() => handleOAuth("google")} className="gap-2">
              {oauthLoading === "google" ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <GoogleIcon />}
              Google
            </Button>
            <Button type="button" variant="outline" disabled={anyLoading} onClick={() => handleOAuth("azure")} className="gap-2">
              {oauthLoading === "microsoft" ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <MicrosoftIcon />}
              Microsoft
            </Button>
          </div>
          <Button type="button" variant="outline" disabled={anyLoading} onClick={() => handleOAuth("linkedin_oidc")} className="w-full gap-2">
            {oauthLoading === "linkedin" ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <LinkedInIcon />}
            Continue with LinkedIn
          </Button>
        </div>

        <div className="relative">
          <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border" /></div>
          <div className="relative flex justify-center text-xs text-muted-foreground">
            <span className="bg-background px-2">or continue with email</span>
          </div>
        </div>

        {/* Sign-in form */}
        {tab === "signin" && (
          <form onSubmit={handleSignIn} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="si-email">Email</Label>
              <Input
                id="si-email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={siEmail}
                onChange={(e) => setSiEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="si-password">Password</Label>
                <Link href="/forgot-password" className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="si-password"
                  type={siShowPw ? "text" : "password"}
                  autoComplete="current-password"
                  value={siPassword}
                  onChange={(e) => setSiPassword(e.target.value)}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setSiShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  tabIndex={-1}
                >
                  {siShowPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {siError && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {siError}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={anyLoading}>
              {siLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Signing in…
                </span>
              ) : "Sign in"}
            </Button>
          </form>
        )}

        {/* Sign-up form */}
        {tab === "signup" && (
          <form onSubmit={handleSignUp} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="su-name">Your name</Label>
              <Input
                id="su-name"
                type="text"
                autoComplete="name"
                placeholder="Priya Sharma"
                value={suFullName}
                onChange={(e) => setSuFullName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="su-company">Company / business name</Label>
              <Input
                id="su-company"
                type="text"
                autoComplete="organization"
                placeholder="Acme Design Studio"
                value={suCompany}
                onChange={(e) => setSuCompany(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="su-email">Work email</Label>
              <Input
                id="su-email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={suEmail}
                onChange={(e) => setSuEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="su-password">Password</Label>
              <div className="relative">
                <Input
                  id="su-password"
                  type={suShowPw ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={suPassword}
                  onChange={(e) => setSuPassword(e.target.value)}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setSuShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  tabIndex={-1}
                >
                  {suShowPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {suError && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {suError}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={anyLoading}>
              {suLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Creating account…
                </span>
              ) : "Create account & start trial"}
            </Button>

            <p className="text-center text-xs text-muted-foreground">
              By creating an account you agree to our Terms of Service.
            </p>
          </form>
        )}

        <p className="text-center text-xs text-muted-foreground/50">by Papr</p>
      </div>
    </div>
  );
}

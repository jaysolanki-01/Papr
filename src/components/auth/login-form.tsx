"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { login, resendVerification } from "@/lib/auth/actions";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";
import { SocialButtons } from "./social-buttons";
import { Field, FormError, PasswordInput, Submit, TextInput } from "./ui";

const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

export function LoginForm({ next, linkError }: { next?: string; linkError: boolean }) {
  const { register, handleSubmit, getValues, formState: { errors } } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" }, mode: "onTouched" });
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(linkError ? "That email link is invalid or has expired. Sign in, or request a new one." : null);
  const [unverified, setUnverified] = useState(false);
  const [resent, setResent] = useState<string | null>(null);
  // Same protection the app has always had: five wrong passwords lock the form for 30 seconds.
  const attempts = useRef(0);
  const lockedUntil = useRef(0);

  function submit(v: LoginInput) {
    setError(null); setUnverified(false); setResent(null);
    if (Date.now() < lockedUntil.current) {
      setError(`Too many failed attempts. Try again in ${Math.ceil((lockedUntil.current - Date.now()) / 1000)}s.`);
      return;
    }
    start(async () => {
      const res = await login(v, next); // redirects on success
      if (res && !res.ok) {
        setUnverified(res.field === "unverified");
        if (res.field === "unverified") { setError(res.error); return; }
        attempts.current += 1;
        if (attempts.current >= MAX_ATTEMPTS) {
          lockedUntil.current = Date.now() + LOCKOUT_SECONDS * 1000;
          attempts.current = 0;
          setError(`Too many failed attempts. Locked for ${LOCKOUT_SECONDS}s.`);
        } else setError(res.error);
      }
    });
  }

  return (
    <>
    <SocialButtons next={next} />
    <form onSubmit={(e) => handleSubmit(submit)(e)} noValidate className="space-y-4">
      {error && <FormError>{error}</FormError>}
      {unverified && (
        <button type="button" className="text-sm underline underline-offset-4"
          onClick={() => start(async () => { const r = await resendVerification(getValues("email")); setResent(r.ok ? "Verification email sent. Check your inbox." : r.error); })}>
          Resend verification email
        </button>
      )}
      {resent && <p role="status" className="text-sm text-muted">{resent}</p>}
      <Field id="email" label="Email" error={errors.email?.message}>
        <TextInput id="email" type="email" autoComplete="username" invalid={!!errors.email} {...register("email")} />
      </Field>
      <Field id="password" label="Password" error={errors.password?.message}>
        <PasswordInput id="password" autoComplete="current-password" invalid={!!errors.password} {...register("password")} />
      </Field>
      <div className="text-right text-sm"><Link href="/forgot-password" className="inline-block py-3 text-muted underline-offset-4 hover:text-white hover:underline">Forgot password?</Link></div>
      <Submit pending={pending}>Sign in</Submit>
    </form>
    </>
  );
}

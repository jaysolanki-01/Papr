"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Circle } from "lucide-react";
import { signUp } from "@/lib/auth/actions";
import { passwordRules, signUpSchema, type SignUpInput } from "@/lib/validations/auth";
import { cn } from "@/lib/utils";
import { SocialButtons } from "./social-buttons";
import { Field, FormError, PasswordInput, Submit, TextInput } from "./ui";

export function SignupForm({ trialDays }: { trialDays: number }) {
  const router = useRouter();
  const { register, handleSubmit, control, setError, formState: { errors } } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: "", email: "", password: "", company: "", phone: "", acceptTerms: false },
    mode: "onTouched",
  });
  const password = useWatch({ control, name: "password" }) ?? "";
  const [pending, start] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    start(async () => {
      const res = await signUp(values);
      if (res.ok) return router.push(`/signup/verify?email=${encodeURIComponent(values.email)}`);
      if (res.field === "email" || res.field === "password") setError(res.field, { message: res.error });
      else setFormError(res.error);
    });
  });

  return (
    <>
    <SocialButtons verb="Sign up with">
      By continuing with a provider you agree to our <Link href="/terms" className="underline underline-offset-4 hover:text-white">Terms</Link> and <Link href="/privacy" className="underline underline-offset-4 hover:text-white">Privacy Policy</Link>.
    </SocialButtons>
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError && <FormError>{formError}</FormError>}
      <Field id="fullName" label="Full name" error={errors.fullName?.message}>
        <TextInput id="fullName" autoComplete="name" invalid={!!errors.fullName} {...register("fullName")} />
      </Field>
      <Field id="email" label="Work email" error={errors.email?.message}>
        <TextInput id="email" type="email" autoComplete="email" invalid={!!errors.email} {...register("email")} />
      </Field>
      <Field id="password" label="Password" error={errors.password?.message}>
        <PasswordInput id="password" autoComplete="new-password" invalid={!!errors.password} aria-describedby="password-rules" {...register("password")} />
        <ul id="password-rules" className="mt-2 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2" aria-label="Password requirements">
          {passwordRules.map((r) => {
            const ok = r.test(password);
            return (
              <li key={r.id} className={cn("flex items-center gap-1.5", ok ? "text-white" : "text-muted")}>
                {ok ? <Check size={13} className="text-accent" aria-hidden /> : <Circle size={13} aria-hidden />}
                {r.label}<span className="sr-only">{ok ? " (met)" : " (not met)"}</span>
              </li>
            );
          })}
        </ul>
      </Field>
      <Field id="company" label="Company name" error={errors.company?.message}>
        <TextInput id="company" autoComplete="organization" invalid={!!errors.company} {...register("company")} />
      </Field>
      <Field id="phone" label="Phone number (optional)" error={errors.phone?.message}>
        <TextInput id="phone" type="tel" autoComplete="tel" invalid={!!errors.phone} {...register("phone")} />
      </Field>

      <div>
        <label className="flex items-start gap-3 text-sm leading-relaxed">
          <input type="checkbox" className="terms-checkbox mt-0.5 size-5 shrink-0 cursor-pointer appearance-none rounded-md border-2 border-white/50 bg-transparent bg-center bg-no-repeat transition-colors checked:border-[#ED2830] checked:bg-[#ED2830] hover:border-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-[invalid=true]:border-[#ED2830]" aria-invalid={!!errors.acceptTerms} {...register("acceptTerms")} />
          <span>I agree to the <Link href="/terms" target="_blank" className="underline underline-offset-4">Terms and Conditions</Link> and the <Link href="/privacy" target="_blank" className="underline underline-offset-4">Privacy Policy</Link>.</span>
        </label>
        {errors.acceptTerms && <p role="alert" className="mt-1.5 text-sm text-accent">{errors.acceptTerms.message}</p>}
      </div>

      <Submit pending={pending}>Create account</Submit>
      <p className="text-center text-xs leading-relaxed text-muted">
        Your {trialDays}-day free trial starts when you verify your email. No credit card required. You choose a paid package after the trial.
      </p>
    </form>
    </>
  );
}

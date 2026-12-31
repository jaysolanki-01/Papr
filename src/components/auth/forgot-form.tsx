"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { requestPasswordReset } from "@/lib/auth/actions";
import { forgotSchema, type ForgotInput } from "@/lib/validations/auth";
import { Field, FormError, Submit, TextInput } from "./ui";

export function ForgotForm() {
  const { register, handleSubmit, formState: { errors } } = useForm<ForgotInput>({ resolver: zodResolver(forgotSchema), defaultValues: { email: "" }, mode: "onTouched" });
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  if (sent)
    return (
      <p role="status" className="rounded-lg border border-border bg-black/40 p-4 text-sm leading-relaxed">
        If an account exists for <strong className="font-medium">{sent}</strong>, we’ve sent a link to reset the password. It can take a minute to arrive.
      </p>
    );
  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => { setError(null); start(async () => { const r = await requestPasswordReset(v); if (r.ok) setSent(v.email); else setError(r.error); }); })}>
      {error && <FormError>{error}</FormError>}
      <Field id="email" label="Email" error={errors.email?.message}>
        <TextInput id="email" type="email" autoComplete="email" invalid={!!errors.email} {...register("email")} />
      </Field>
      <Submit pending={pending}>Send reset link</Submit>
    </form>
  );
}

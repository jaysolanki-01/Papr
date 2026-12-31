"use client";

import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Circle } from "lucide-react";
import { updatePassword } from "@/lib/auth/actions";
import { passwordRules, resetSchema, type ResetInput } from "@/lib/validations/auth";
import { cn } from "@/lib/utils";
import { Field, FormError, PasswordInput, Submit } from "./ui";

export function ResetForm() {
  const { register, handleSubmit, control, setError: setFieldError, formState: { errors } } = useForm<ResetInput>({ resolver: zodResolver(resetSchema), defaultValues: { password: "", confirm: "" }, mode: "onTouched" });
  const password = useWatch({ control, name: "password" }) ?? "";
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => { setError(null); start(async () => { const r = await updatePassword(v); if (r && !r.ok) { if (r.field === "password") setFieldError("password", { message: r.error }); else setError(r.error); } }); })}>
      {error && <FormError>{error}</FormError>}
      <Field id="password" label="New password" error={errors.password?.message}>
        <PasswordInput id="password" autoComplete="new-password" invalid={!!errors.password} {...register("password")} />
        <ul className="mt-2 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2" aria-label="Password requirements">
          {passwordRules.map((r) => { const ok = r.test(password); return (
            <li key={r.id} className={cn("flex items-center gap-1.5", ok ? "text-white" : "text-muted")}>
              {ok ? <Check size={13} className="text-accent" aria-hidden /> : <Circle size={13} aria-hidden />}{r.label}<span className="sr-only">{ok ? " (met)" : " (not met)"}</span>
            </li>); })}
        </ul>
      </Field>
      <Field id="confirm" label="Confirm new password" error={errors.confirm?.message}>
        <PasswordInput id="confirm" autoComplete="new-password" invalid={!!errors.confirm} {...register("confirm")} />
      </Field>
      <Submit pending={pending}>Update password</Submit>
    </form>
  );
}

"use client";

import { forwardRef, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

export const inputCls =
  "w-full rounded-lg border border-border bg-black px-3 py-2.5 text-sm text-white placeholder:text-[#666] focus:border-accent focus:outline-none";

export function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-accent">{error}</p>}
    </div>
  );
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function TextInput({ invalid, className, id, ...p }, ref) {
  return <input ref={ref} id={id} aria-invalid={invalid || undefined} aria-describedby={invalid ? `${id}-error` : undefined} className={cn(inputCls, "t-shake-invalid min-h-11", invalid && "border-accent", className)} {...p} />;
});

export const PasswordInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function PasswordInput({ invalid, id, ...p }, ref) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <TextInput ref={ref} id={id} invalid={invalid} type={show ? "text" : "password"} className="pr-12" {...p} />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}
        className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted hover:text-white">
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
});

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}

export function Submit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={pending} className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent-fill px-6 font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3)] transition hover:bg-[#C81F26] active:scale-[0.99] disabled:opacity-60">
      {pending ? "Please wait…" : children}
    </button>
  );
}

export function FormError({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="rounded-lg border border-accent/50 bg-accent/10 px-3 py-2.5 text-sm">{children}</p>;
}


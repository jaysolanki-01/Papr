import type { Metadata } from "next";
import { Mail } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResendButton } from "@/components/auth/resend-button";
import { AuthCard } from "@/components/auth/ui";
import { TRIAL_DAYS } from "@/config/auth";

export const metadata: Metadata = { title: "Check your email", robots: { index: false, follow: false } };

async function Card({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  return (
    <AuthCard title="Check your email" subtitle={email ? <>We’ve sent a verification link to <strong className="font-medium text-white">{email}</strong>.</> : "We’ve sent you a verification link."}>
      <div className="space-y-5 text-sm leading-relaxed text-muted">
        <Mail size={28} className="text-accent" aria-hidden />
        <p>Open the link to verify your address. Your {TRIAL_DAYS}-day free trial starts as soon as you do. If you don’t see the email, check your spam folder.</p>
        {email && <ResendButton email={email} />}
        <p><Link href="/signup" className="text-sm text-white underline underline-offset-4">Change email address</Link></p>
      </div>
    </AuthCard>
  );
}

export default function VerifyPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  return (
    <AuthShell>
      <Suspense fallback={<AuthCard title="Check your email"><div className="h-40" /></AuthCard>}>
        <Card searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

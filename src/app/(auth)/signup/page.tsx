import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";
import { AuthCard } from "@/components/auth/ui";
import { TRIAL_DAYS } from "@/config/auth";

export const metadata: Metadata = {
  title: "Start your 7-day free trial",
  description: "Create your Papr account. 7-day free trial, no credit card required. Send proposals, create GST invoices and track what every client owes.",
};

export default function SignupPage() {
  return (
    <AuthShell>
      <AuthCard
        title={`Start your ${TRIAL_DAYS}-day free trial`}
        subtitle={<>Full access to every available feature. No credit card required. Already registered? <Link href="/login" className="text-white underline underline-offset-4">Sign in</Link>.</>}
      >
        <SignupForm trialDays={TRIAL_DAYS} />
      </AuthCard>
    </AuthShell>
  );
}

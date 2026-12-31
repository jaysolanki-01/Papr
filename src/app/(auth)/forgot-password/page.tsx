import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotForm } from "@/components/auth/forgot-form";
import { AuthCard } from "@/components/auth/ui";

export const metadata: Metadata = { title: "Reset your password", description: "Request a link to choose a new Papr password.", robots: { index: false, follow: false } };

export default function ForgotPage() {
  return (
    <AuthShell>
      <AuthCard title="Reset your password" subtitle={<>Enter your email and we’ll send a link to choose a new password. <Link href="/login" className="text-white underline underline-offset-4">Back to sign in</Link>.</>}>
        <ForgotForm />
      </AuthCard>
    </AuthShell>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetForm } from "@/components/auth/reset-form";
import { AuthCard } from "@/components/auth/ui";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false } };

async function Card() {
  const user = (await (await createClient()).auth.getUser()).data.user;
  if (!user)
    return (
      <AuthCard title="This link has expired" subtitle="Password reset links can only be used once and expire after a short time.">
        <Link href="/forgot-password" className="text-sm text-white underline underline-offset-4">Request a new link</Link>
      </AuthCard>
    );
  return (
    <AuthCard title="Choose a new password">
      <ResetForm />
    </AuthCard>
  );
}

export default function ResetPage() {
  return (
    <AuthShell>
      <Suspense fallback={<AuthCard title="Choose a new password"><div className="h-40" /></AuthCard>}>
        <Card />
      </Suspense>
    </AuthShell>
  );
}

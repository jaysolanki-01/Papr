import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { AuthCard } from "@/components/auth/ui";

export const metadata: Metadata = { title: "Sign in", description: "Sign in to your Papr account.", robots: { index: false, follow: false } };

async function Card({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <AuthCard title="Sign in to Papr" subtitle={<>New here? <Link href="/signup" className="text-white underline underline-offset-4">Start your free trial</Link>.</>}>
      <LoginForm next={next} linkError={error === "link"} />
    </AuthCard>
  );
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  return (
    <AuthShell>
      <Suspense fallback={<AuthCard title="Sign in to Papr"><div className="h-64" /></AuthCard>}>
        <Card searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

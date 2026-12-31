import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Papr account.",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  return <AuthPage defaultTab={tab === "signup" ? "signup" : "signin"} />;
}

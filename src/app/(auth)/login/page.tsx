import { AuthPage } from "@/components/auth/auth-page";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  return <AuthPage defaultTab={tab === "signup" ? "signup" : "signin"} />;
}

"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { createWorkspace } from "@/app/actions/onboarding";
import { WEBSITE_URL } from "@/config/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthCard, Field, FormError, Submit, TextInput } from "@/components/auth/ui";

export default function SocialOnboardingPage() {
  const [companyName, setCompanyName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [isEmailSignup, setIsEmailSignup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) { router.replace("/login"); return; }
      const meta = data.user.user_metadata ?? {};
      const fromEmail = meta.signup_source === "papr-app";
      setIsEmailSignup(fromEmail);
      if (fromEmail) setAcceptTerms(true);
      if (meta.full_name) setOwnerName(meta.full_name as string);
      if (meta.company_name) setCompanyName(meta.company_name as string);
      setChecking(false);
    });
  }, [router]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!acceptTerms) {
      setError("You need to accept the Terms and Privacy Policy to continue.");
      return;
    }
    setError(null);
    setLoading(true);
    const fd = new FormData();
    fd.set("companyName", companyName);
    fd.set("ownerName", ownerName);
    const result = await createWorkspace(fd);
    if (!result.success) {
      setError(result.error ?? "Setup failed. Please try again.");
      setLoading(false);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  if (checking) {
    return (
      <AuthShell>
        <AuthCard title="Setting up your account…">
          <div className="h-32" />
        </AuthCard>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <AuthCard
        title="Set up your workspace"
        subtitle="Just two details and you're ready to go."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <FormError>{error}</FormError>}
          <Field id="ownerName" label="Your name">
            <TextInput
              id="ownerName"
              autoComplete="name"
              placeholder="Priya Sharma"
              value={ownerName}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setOwnerName(e.target.value)}
              required
            />
          </Field>
          <Field id="companyName" label="Company / business name">
            <TextInput
              id="companyName"
              autoComplete="organization"
              placeholder="Acme Design Studio"
              value={companyName}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setCompanyName(e.target.value)}
              required
            />
          </Field>
          {!isEmailSignup && (
            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                id="terms"
                className="mt-0.5 accent-accent"
                checked={acceptTerms}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setAcceptTerms(e.target.checked)}
              />
              <label htmlFor="terms" className="text-xs leading-relaxed text-muted">
                I agree to the{" "}
                <a
                  href={`${WEBSITE_URL}/terms`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4 hover:text-white"
                >
                  Terms
                </a>
                {" "}and{" "}
                <a
                  href={`${WEBSITE_URL}/privacy`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4 hover:text-white"
                >
                  Privacy Policy
                </a>
                .
              </label>
            </div>
          )}
          <Submit pending={loading}>Go to dashboard</Submit>
        </form>
      </AuthCard>
    </AuthShell>
  );
}

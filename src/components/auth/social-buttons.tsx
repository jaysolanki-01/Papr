"use client";

import { useState, useTransition } from "react";
import { signInWithProvider, type SocialProvider } from "@/lib/auth/actions";
import { FormError } from "./ui";

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}
function MicrosoftLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 21 21" aria-hidden>
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}

function LinkedInLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
      <rect width="24" height="24" rx="4" fill="#0A66C2" />
      <path fill="#fff" d="M6.94 9.5H4.2V19h2.74V9.5zM5.57 5a1.59 1.59 0 100 3.18 1.59 1.59 0 000-3.18zM19.8 13.6c0-2.6-1.4-4.3-3.6-4.3-1.2 0-2.1.6-2.5 1.3V9.5H11V19h2.74v-5.1c0-1.3.6-2.2 1.8-2.2 1.1 0 1.7.8 1.7 2.2V19H20v-5.4z" />
    </svg>
  );
}

const META: Record<SocialProvider, { name: string; icon: React.ReactNode }> = {
  google: { name: "Google", icon: <GoogleG /> },
  microsoft: { name: "Microsoft", icon: <MicrosoftLogo /> },
  linkedin: { name: "LinkedIn", icon: <LinkedInLogo /> },
};

/**
 * Which buttons appear. Set NEXT_PUBLIC_AUTH_PROVIDERS (comma separated) to change it, e.g. "google,microsoft,linkedin".
 * Only list a provider once it is switched on in Supabase.
 */
function enabledProviders(): SocialProvider[] {
  const raw = process.env.NEXT_PUBLIC_AUTH_PROVIDERS ?? "";
  if (!raw.trim()) return [];
  return raw.split(",").map((x) => x.trim().toLowerCase()).filter((x): x is SocialProvider => x in META);
}

/** Provider buttons plus an "or" divider. Used above the email forms on /login and /signup. */
export function SocialButtons({ next, verb = "Continue with", children }: { next?: string; verb?: string; children?: React.ReactNode }) {
  const [pendingProvider, setPending] = useState<SocialProvider | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const providers = enabledProviders();
  if (providers.length === 0) return null;
  return (
    <div className="mb-6 space-y-3">
      {error && <FormError>{error}</FormError>}
      {providers.map((p) => (
        <button
          key={p}
          type="button"
          disabled={pending}
          onClick={() => {
            setError(null);
            setPending(p);
            start(async () => {
              const res = await signInWithProvider(p, next);
              if (res.ok) window.location.assign(res.url);
              else { setError(res.error); setPending(null); }
            });
          }}
          className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-border bg-white px-4 text-[0.95rem] font-medium text-[#1f1f1f] transition-colors hover:bg-[#f2f2f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {META[p].icon} {pending && pendingProvider === p ? `Redirecting to ${META[p].name}…` : `${verb} ${META[p].name}`}
        </button>
      ))}
      {children && <p className="pt-1 text-center text-xs leading-relaxed text-muted">{children}</p>}
      <div className="flex items-center gap-3 pt-2 text-xs text-muted" aria-hidden>
        <span className="h-px flex-1 bg-border" /> or use your email <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}

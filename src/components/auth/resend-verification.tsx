"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const COOLDOWN_SECONDS = 60;

/** Sends the signup confirmation email again. Waits 60 seconds between sends. */
export function ResendVerification({ email, next = "/onboarding", autoStartCooldown = false }: { email: string; next?: string; autoStartCooldown?: boolean }) {
  const [cooldown, setCooldown] = useState(autoStartCooldown ? COOLDOWN_SECONDS : 0);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function resend() {
    setSending(true);
    setMsg(null);
    const supabase = createClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    setSending(false);
    if (error) {
      const rate = error.code === "over_email_send_rate_limit" || /rate limit|too many/i.test(error.message);
      setMsg({ ok: false, text: rate ? "Please wait a minute before asking for another email." : "We couldn't send the email just now. Please try again in a few minutes, or write to support@paprnow.in." });
      if (rate) setCooldown(COOLDOWN_SECONDS);
      return;
    }
    setMsg({ ok: true, text: `Email sent to ${email}. It can take a minute. Check your spam folder too.` });
    setCooldown(COOLDOWN_SECONDS);
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={resend}
        disabled={sending || cooldown > 0 || !email}
        className="inline-flex h-9 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
      >
        {sending ? "Sending…" : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend verification email"}
      </button>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-muted-foreground" : "text-destructive"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState, useTransition } from "react";
import { resendVerification } from "@/lib/auth/actions";

export function ResendButton({ email }: { email: string }) {
  const [cooldown, setCooldown] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  return (
    <div>
      <button type="button" disabled={pending || cooldown > 0}
        onClick={() => start(async () => { const r = await resendVerification(email); setMsg({ ok: r.ok, text: r.ok ? "Email sent again." : r.error }); if (r.ok) setCooldown(60); })}
        className="inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm hover:bg-white/5 disabled:opacity-50">
        {pending ? "Sending…" : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend email"}
      </button>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`mt-3 text-sm ${msg.ok ? "text-muted" : "text-accent"}`}>{msg.text}</p>}
    </div>
  );
}

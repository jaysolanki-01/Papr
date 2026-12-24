"use client";

import { useState } from "react";
import { Link2, Copy, CheckCheck, ExternalLink } from "lucide-react";

interface PaymentLinkButtonProps {
  invoiceId: string;
  existingUrl?: string | null;
}

export function PaymentLinkButton({ invoiceId, existingUrl }: PaymentLinkButtonProps) {
  const [url, setUrl] = useState<string | null>(existingUrl ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/payment-link`, { method: "POST" });
      const data = await res.json() as { url?: string; error?: string };
      if (!res.ok || data.error) {
        setError(data.error ?? "Failed to generate link");
      } else if (data.url) {
        setUrl(data.url);
      }
    } catch {
      setError("Network error — please try again");
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback: select text
    }
  }

  if (url) {
    return (
      <div className="flex items-center gap-2">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-green-600/30 bg-green-950/20 px-3 py-2 text-sm font-medium text-green-400 hover:bg-green-950/40 transition-colors"
        >
          <ExternalLink className="h-4 w-4" />
          Pay Now Link
        </a>
        <button
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          {copied ? <CheckCheck className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <button
        onClick={generate}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:border-foreground/30 disabled:opacity-60 transition-colors"
      >
        <Link2 className="h-4 w-4" />
        {loading ? "Generating…" : "Generate Payment Link"}
      </button>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

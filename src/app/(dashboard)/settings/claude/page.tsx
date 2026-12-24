import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { McpTokenCard } from "./mcp-token-card";

export const metadata = { title: "Claude AI" };

export default function ClaudeSettingsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/settings"
          className="rounded-md p-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Claude AI</h1>
          <p className="text-sm text-muted-foreground">
            Connect Papr to Claude to manage invoices, proposals and more with AI.
          </p>
        </div>
      </div>

      <McpTokenCard />
    </div>
  );
}

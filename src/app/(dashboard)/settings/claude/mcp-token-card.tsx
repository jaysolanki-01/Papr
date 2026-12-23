"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Copy, RefreshCw, Trash2, Check, Bot } from "lucide-react";

const MCP_SERVER_URL = "https://papr.sarvopaya.com/api/mcp";

interface TokenData {
  token: string;
  created_at: string;
  last_used_at: string | null;
}

export function McpTokenCard() {
  const [tokenData, setTokenData] = useState<TokenData | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [copied, setCopied] = useState<"token" | "url" | null>(null);

  const fetchToken = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/mcp/token");
      const { token } = await res.json();
      setTokenData(token);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchToken(); }, [fetchToken]);

  async function generateToken() {
    setGenerating(true);
    try {
      const res = await fetch("/api/mcp/token", { method: "POST" });
      const { token } = await res.json();
      setTokenData(token);
    } finally {
      setGenerating(false);
    }
  }

  async function revokeToken() {
    if (!confirm("Revoke your MCP token? Claude will lose access immediately.")) return;
    setRevoking(true);
    try {
      await fetch("/api/mcp/token", { method: "DELETE" });
      setTokenData(null);
    } finally {
      setRevoking(false);
    }
  }

  async function copyText(text: string, type: "token" | "url") {
    await navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  }

  const claudeConfig = tokenData
    ? JSON.stringify(
        {
          mcpServers: {
            papr: {
              command: "npx",
              args: ["-y", "papr-mcp"],
              env: {
                PAPR_MCP_TOKEN: tokenData.token,
              },
            },
          },
        },
        null,
        2
      )
    : null;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
              <Bot className="h-5 w-5 text-muted-foreground" />
            </div>
            <div>
              <CardTitle>MCP Access Token</CardTitle>
              <CardDescription>
                Used to connect Claude AI to your Papr account
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
          ) : tokenData ? (
            <>
              <div className="flex gap-2">
                <Input
                  value={tokenData.token}
                  readOnly
                  className="font-mono text-sm"
                  type="password"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => copyText(tokenData.token, "token")}
                >
                  {copied === "token" ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
              {tokenData.last_used_at && (
                <p className="text-xs text-muted-foreground">
                  Last used: {new Date(tokenData.last_used_at).toLocaleString()}
                </p>
              )}
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={generateToken}
                  disabled={generating}
                >
                  <RefreshCw className="mr-2 h-3.5 w-3.5" />
                  Rotate token
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={revokeToken}
                  disabled={revoking}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="mr-2 h-3.5 w-3.5" />
                  Revoke
                </Button>
              </div>
            </>
          ) : (
            <Button onClick={generateToken} disabled={generating}>
              {generating ? "Generating..." : "Generate token"}
            </Button>
          )}
        </CardContent>
      </Card>

      {tokenData && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Connector URL</CardTitle>
              <CardDescription>Add this URL in Claude.ai connector settings</CardDescription>
            </CardHeader>
            <CardContent className="flex gap-2">
              <Input value={MCP_SERVER_URL} readOnly className="font-mono text-sm" />
              <Button
                variant="outline"
                size="icon"
                onClick={() => copyText(MCP_SERVER_URL, "url")}
              >
                {copied === "url" ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Claude Desktop Config</CardTitle>
              <CardDescription>
                Or paste this into your <code className="text-xs">claude_desktop_config.json</code>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">
                {claudeConfig}
              </pre>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

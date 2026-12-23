/* eslint-disable @typescript-eslint/no-explicit-any */
import { type NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createMcpServer } from "@/lib/mcp/tools";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

// GET — basic health check so Claude.ai can confirm the server exists
export async function GET() {
  return NextResponse.json(
    { name: "papr", version: "1.0.0", protocol: "mcp" },
    { headers: CORS }
  );
}

async function resolveToken(token: string): Promise<string | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("mcp_tokens")
    .select("company_id")
    .eq("token", token)
    .single();
  if (error || !data) return null;
  supabase
    .from("mcp_tokens")
    .update({ last_used_at: new Date().toISOString() })
    .eq("token", token)
    .then(() => {});
  return data.company_id as string;
}

export async function POST(request: NextRequest) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400, headers: CORS });
  }

  const { method, id, params } = body;

  // initialize — no auth needed; confirms this is an MCP server
  if (method === "initialize") {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: params?.protocolVersion ?? "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "papr", version: "1.0.0" },
        },
      },
      { headers: CORS }
    );
  }

  if (method === "notifications/initialized") {
    return new Response(null, { status: 204, headers: CORS });
  }

  // All other methods require a valid Bearer token
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : null;

  if (!token) {
    return NextResponse.json(
      { jsonrpc: "2.0", id, error: { code: -32001, message: "Missing token" } },
      { status: 401, headers: CORS }
    );
  }

  const companyId = await resolveToken(token);
  if (!companyId) {
    return NextResponse.json(
      { jsonrpc: "2.0", id, error: { code: -32001, message: "Invalid token" } },
      { status: 401, headers: CORS }
    );
  }

  // Dispatch via in-memory transport to the MCP server
  const adminSupabase = createAdminClient();
  const server = createMcpServer(adminSupabase, companyId);

  return new Promise<NextResponse>((resolve) => {
    const transport: any = {
      onmessage: null,
      onclose: null,
      onerror: null,
      start: async () => {},
      close: async () => {},
      send: async (msg: any) => {
        resolve(NextResponse.json(msg, { headers: CORS }));
      },
    };

    server.connect(transport).then(() => {
      if (transport.onmessage) {
        transport.onmessage({ jsonrpc: "2.0", ...body });
      }
    });
  });
}

export async function DELETE() {
  return new Response(null, { status: 204, headers: CORS });
}

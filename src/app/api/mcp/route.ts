import { type NextRequest } from "next/server";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createAdminClient } from "@/lib/supabase/admin";
import { createMcpServer } from "@/lib/mcp/tools";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

async function resolveToken(token: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("mcp_tokens")
    .select("user_id, company_id")
    .eq("token", token)
    .single();
  if (error || !data) return null;

  supabase
    .from("mcp_tokens")
    .update({ last_used_at: new Date().toISOString() })
    .eq("token", token)
    .then(() => {});

  return { companyId: data.company_id as string };
}

function addCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) headers.set(k, v);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function handleMcp(request: NextRequest): Promise<Response> {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;

  if (!token) {
    return addCors(
      new Response(JSON.stringify({ error: "Missing Authorization header" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })
    );
  }

  const session = await resolveToken(token);
  if (!session) {
    return addCors(
      new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })
    );
  }

  const adminSupabase = createAdminClient();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  const server = createMcpServer(adminSupabase, session.companyId);
  await server.connect(transport);

  const response = await transport.handleRequest(request);
  return addCors(response);
}

export async function GET(request: NextRequest) {
  return handleMcp(request);
}

export async function POST(request: NextRequest) {
  return handleMcp(request);
}

export async function DELETE(request: NextRequest) {
  return handleMcp(request);
}

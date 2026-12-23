import { type NextRequest } from "next/server";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createAdminClient } from "@/lib/supabase/admin";
import { createMcpServer } from "@/lib/mcp/tools";

async function resolveToken(token: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("mcp_tokens")
    .select("user_id, company_id")
    .eq("token", token)
    .single();
  if (error || !data) return null;

  // Update last_used_at without blocking
  supabase
    .from("mcp_tokens")
    .update({ last_used_at: new Date().toISOString() })
    .eq("token", token)
    .then(() => {});

  return { companyId: data.company_id as string };
}

async function handleMcp(request: NextRequest): Promise<Response> {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;

  if (!token) {
    return new Response(JSON.stringify({ error: "Missing Authorization header" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const session = await resolveToken(token);
  if (!session) {
    return new Response(JSON.stringify({ error: "Invalid token" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const adminSupabase = createAdminClient();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless — works on Vercel serverless
  });

  const server = createMcpServer(adminSupabase, session.companyId);
  await server.connect(transport);

  return transport.handleRequest(request);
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

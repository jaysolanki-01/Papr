import { type NextRequest, NextResponse } from "next/server";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

// Token endpoint — exchanges the auth code (which IS the MCP token) for an access token
export async function POST(request: NextRequest) {
  let code: string | null = null;

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const body = await request.json();
    code = body.code;
  } else {
    const body = await request.formData();
    code = body.get("code") as string | null;
  }

  if (!code) {
    return NextResponse.json({ error: "invalid_grant" }, { status: 400, headers: CORS });
  }

  return NextResponse.json(
    {
      access_token: code,
      token_type: "bearer",
      scope: "mcp",
    },
    { headers: CORS }
  );
}

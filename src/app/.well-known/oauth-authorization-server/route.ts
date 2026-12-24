import { NextResponse } from "next/server";

const BASE = "https://papr.sarvopaya.com";

export async function GET() {
  return NextResponse.json(
    {
      issuer: BASE,
      authorization_endpoint: `${BASE}/api/mcp/oauth/authorize`,
      token_endpoint: `${BASE}/api/mcp/oauth/token`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code"],
      code_challenge_methods_supported: ["S256"],
    },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=3600",
      },
    }
  );
}

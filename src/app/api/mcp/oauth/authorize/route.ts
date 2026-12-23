import { type NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// GET — show the login form
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const redirect_uri = searchParams.get("redirect_uri") ?? "";
  const state = searchParams.get("state") ?? "";
  const client_id = searchParams.get("client_id") ?? "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Connect Papr to Claude</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background: #0f0f0f;
    color: #fff;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }
  .card {
    background: #1a1a1a;
    border: 1px solid #2a2a2a;
    border-radius: 12px;
    padding: 2rem;
    width: 100%;
    max-width: 400px;
  }
  .logo {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 1.5rem;
  }
  .logo-icon {
    width: 36px;
    height: 36px;
    background: #db1a2b;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 18px;
  }
  .logo-name { font-size: 1.25rem; font-weight: 600; }
  h1 { font-size: 1.1rem; font-weight: 500; color: #ccc; margin-bottom: 1.5rem; }
  label { display: block; font-size: 0.85rem; color: #aaa; margin-bottom: 0.4rem; }
  input {
    width: 100%;
    background: #111;
    border: 1px solid #333;
    border-radius: 8px;
    color: #fff;
    padding: 0.65rem 0.9rem;
    font-size: 0.95rem;
    margin-bottom: 1rem;
    outline: none;
    transition: border-color 0.15s;
  }
  input:focus { border-color: #db1a2b; }
  button {
    width: 100%;
    background: #db1a2b;
    color: #fff;
    border: none;
    border-radius: 8px;
    padding: 0.75rem;
    font-size: 1rem;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.15s;
  }
  button:hover { opacity: 0.9; }
  button:disabled { opacity: 0.5; cursor: not-allowed; }
  .error {
    background: #3b1111;
    border: 1px solid #7f1d1d;
    border-radius: 8px;
    color: #fca5a5;
    padding: 0.75rem 1rem;
    font-size: 0.875rem;
    margin-bottom: 1rem;
  }
</style>
</head>
<body>
<div class="card">
  <div class="logo">
    <div class="logo-icon">P</div>
    <span class="logo-name">Papr</span>
  </div>
  <h1>Sign in to connect Papr to Claude</h1>
  <div id="error" class="error" style="display:none"></div>
  <form id="form">
    <input type="hidden" name="redirect_uri" value="${redirect_uri}">
    <input type="hidden" name="state" value="${state}">
    <input type="hidden" name="client_id" value="${client_id}">
    <label for="email">Email</label>
    <input id="email" name="email" type="email" placeholder="you@example.com" required autocomplete="email">
    <label for="password">Password</label>
    <input id="password" name="password" type="password" placeholder="••••••••" required autocomplete="current-password">
    <button id="btn" type="submit">Connect Papr</button>
  </form>
</div>
<script>
document.getElementById('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('btn');
  const errEl = document.getElementById('error');
  btn.disabled = true;
  btn.textContent = 'Connecting...';
  errEl.style.display = 'none';

  const data = new FormData(e.target);
  const res = await fetch('/api/mcp/oauth/authorize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: data.get('email'),
      password: data.get('password'),
      redirect_uri: data.get('redirect_uri'),
      state: data.get('state'),
      client_id: data.get('client_id'),
    }),
  });

  const json = await res.json();
  if (json.redirect) {
    window.location.href = json.redirect;
  } else {
    errEl.textContent = json.error ?? 'Login failed';
    errEl.style.display = 'block';
    btn.disabled = false;
    btn.textContent = 'Connect Papr';
  }
});
</script>
</body>
</html>`;

  return new Response(html, { headers: { "Content-Type": "text/html" } });
}

// POST — authenticate and redirect with code
export async function POST(request: NextRequest) {
  const { email, password, redirect_uri, state } = await request.json();

  if (!email || !password) {
    return NextResponse.json({ error: "Email and password required" }, { status: 400 });
  }

  // Authenticate with Supabase
  const supabaseClient = await createClient();
  const { data: authData, error: authError } = await supabaseClient.auth.signInWithPassword({
    email,
    password,
  });

  if (authError || !authData.user) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  // Get profile for company_id
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("company_id")
    .eq("id", authData.user.id)
    .single();

  if (!profile) {
    return NextResponse.json({ error: "Account setup incomplete" }, { status: 400 });
  }

  // Create or rotate MCP token
  const { data: tokenRow } = await admin
    .from("mcp_tokens")
    .upsert(
      { user_id: authData.user.id, company_id: profile.company_id, token: crypto.randomUUID() },
      { onConflict: "user_id" }
    )
    .select("token")
    .single();

  if (!tokenRow) {
    return NextResponse.json({ error: "Failed to create token" }, { status: 500 });
  }

  // Redirect back to Claude with the token as the auth code
  const redirectUrl = new URL(redirect_uri);
  redirectUrl.searchParams.set("code", tokenRow.token);
  if (state) redirectUrl.searchParams.set("state", state);

  return NextResponse.json({ redirect: redirectUrl.toString() });
}

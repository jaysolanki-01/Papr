import { beforeEach, describe, expect, it, vi } from "vitest";

const exchange = vi.fn(), verifyOtp = vi.fn(), maybeSingle = vi.fn();
const signOut = vi.fn(async () => ({ error: null }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { exchangeCodeForSession: exchange, verifyOtp, signOut } }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }) }) }));

import { NextRequest } from "next/server";
import { GET } from "./route";

const call = async (qs: string) => {
  const res = await GET(new NextRequest(`https://app.paprnow.in/auth/callback${qs}`));
  return new URL(res.headers.get("location")!).pathname + new URL(res.headers.get("location")!).search;
};

beforeEach(() => {
  vi.clearAllMocks();
  exchange.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
  verifyOtp.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
  maybeSingle.mockResolvedValue({ data: { id: "u1" } });
});

describe("/auth/callback", () => {
  it("sends a link with no code to the sign-in page with an error", async () => {
    expect(await call("")).toBe("/login?error=link");
  });
  it("sends a failed exchange to the sign-in page with an error", async () => {
    exchange.mockResolvedValue({ data: { user: null }, error: { message: "bad" } });
    expect(await call("?code=abc")).toBe("/login?error=link");
  });
  it("a new user with no workspace yet goes to onboarding, after verifying their email", async () => {
    maybeSingle.mockResolvedValue({ data: null });
    expect(await call("?code=abc&next=/onboarding")).toBe("/onboarding/social");
    expect(await call("?code=abc")).toBe("/onboarding/social");
  });
  it("an existing user goes where they were heading, or to the dashboard", async () => {
    expect(await call("?code=abc&next=/invoices")).toBe("/invoices");
    expect(await call("?code=abc")).toBe("/dashboard");
  });
  it("ignores an unsafe next", async () => {
    expect(await call("?code=abc&next=//evil.com")).toBe("/dashboard");
    expect(await call("?code=abc&next=https://evil.com")).toBe("/dashboard");
  });
  it("the sign-up confirmation link shows the thank-you page first", async () => {
    maybeSingle.mockResolvedValue({ data: null });
    expect(await call("?token_hash=h&type=signup&next=/dashboard")).toBe("/email-verified");
    expect(signOut).toHaveBeenCalled(); // they log in themselves from the thank-you page
    maybeSingle.mockResolvedValue({ data: { id: "p" } });
    expect(await call("?token_hash=h&type=signup")).toBe("/email-verified");
  });
  it("a password reset link goes straight to the new-password page", async () => {
    maybeSingle.mockResolvedValue({ data: null });
    expect(await call("?code=abc&next=/reset-password")).toBe("/reset-password");
  });
  it("token-hash links (email templates) verify the same way", async () => {
    maybeSingle.mockResolvedValue({ data: null });
    expect(await call("?token_hash=h&type=magiclink&next=/onboarding")).toBe("/onboarding/social");
    expect(verifyOtp).toHaveBeenCalledWith({ type: "magiclink", token_hash: "h" });
    verifyOtp.mockResolvedValue({ data: { user: null }, error: { message: "expired" } });
    expect(await call("?token_hash=h&type=signup")).toBe("/login?error=link");
  });
});

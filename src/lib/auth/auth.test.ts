import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = {
  signUp: vi.fn(), signInWithPassword: vi.fn(), resend: vi.fn(), resetPasswordForEmail: vi.fn(),
  getUser: vi.fn(), updateUser: vi.fn(), signInWithOAuth: vi.fn(), signOut: vi.fn(async () => ({ error: null })),
};
const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth, rpc }) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "app.paprnow.in", "x-forwarded-proto": "https", "x-forwarded-for": "1.2.3.4" }) }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`REDIRECT:${to}`); } }));

import { login, requestPasswordReset, resendVerification, signInWithProvider, signUp, updatePassword } from "./actions";
import { safeNext } from "./safe-next";
import { forgotSchema, loginSchema, passwordSchema, signUpSchema } from "../validations/auth";

const good = { fullName: "Asha Mehta", email: "Asha@Studio.in", password: "Str0ngPassword", company: "Studio Asha", phone: "", acceptTerms: true };

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ data: true, error: null });
  auth.signUp.mockResolvedValue({ error: null });
});

describe("password policy (one rule for sign-up, reset and profile)", () => {
  it("needs 10+ characters, lower, upper and a digit", () => {
    expect(passwordSchema.safeParse("Str0ngPassword").success).toBe(true);
    for (const bad of ["Short1a", "alllowercase123", "ALLUPPERCASE123", "NoDigitsHereAtAll", "A".repeat(80) + "a1"]) expect(passwordSchema.safeParse(bad).success).toBe(false);
  });
  it("sign-up needs terms accepted, a name, a company", () => {
    expect(signUpSchema.safeParse(good).success).toBe(true);
    expect(signUpSchema.safeParse({ ...good, acceptTerms: false }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...good, company: "" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...good, phone: "abc" }).success).toBe(false);
  });
  it("login and forgot schemas need a valid email", () => {
    expect(loginSchema.safeParse({ email: "x", password: "p" }).success).toBe(false);
    expect(forgotSchema.safeParse({ email: "a@b.in" }).success).toBe(true);
  });
});

describe("safeNext", () => {
  it("allows same-site paths only and defaults to the dashboard", () => {
    expect(safeNext("/invoices")).toBe("/invoices");
    expect(safeNext("//evil.com")).toBe("/dashboard");
    expect(safeNext("https://evil.com")).toBe("/dashboard");
    expect(safeNext(undefined)).toBe("/dashboard");
  });
});

describe("signUp", () => {
  it("creates the user once with the app metadata and sends the link to /auth/callback?next=/account/onboarding", async () => {
    expect(await signUp(good)).toEqual({ ok: true });
    expect(auth.signUp).toHaveBeenCalledTimes(1);
    const arg = auth.signUp.mock.calls[0][0];
    expect(arg.email).toBe("asha@studio.in");
    expect(arg.options.emailRedirectTo).toBe("https://app.paprnow.in/auth/callback?next=/account/onboarding");
    expect(arg.options.data).toMatchObject({ signup_source: "papr-app", full_name: "Asha Mehta", first_name: "Asha", company_name: "Studio Asha" });
  });
  it("refuses throwaway email addresses before calling Supabase", async () => {
    const r = await signUp({ ...good, email: "x@mailinator.com" });
    expect(r.ok).toBe(false);
    expect(auth.signUp).not.toHaveBeenCalled();
  });
  it("stops when the network has made too many attempts", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    const r = await signUp(good);
    expect(r).toMatchObject({ ok: false });
    expect(auth.signUp).not.toHaveBeenCalled();
  });
  it("gives friendly messages and never leaks the raw error", async () => {
    auth.signUp.mockResolvedValue({ error: { code: "weak_password", status: 422, name: "AuthWeakPasswordError", message: "raw" } });
    expect(await signUp(good)).toMatchObject({ ok: false, field: "password" });
    auth.signUp.mockResolvedValue({ error: { code: "unexpected_failure", status: 500, name: "AuthApiError", message: "smtp boom" } });
    const r = await signUp(good);
    expect(r.ok === false && r.error).toContain("confirmation email");
    expect(r.ok === false && r.error).not.toContain("smtp boom");
    auth.signUp.mockResolvedValue({ error: { code: "over_email_send_rate_limit", status: 429, name: "x", message: "x" } });
    expect(await signUp(good)).toMatchObject({ ok: false });
  });
});

describe("login", () => {
  it("lower-cases the email and goes to the dashboard", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: null });
    await expect(login({ email: "A@B.in", password: "x" })).rejects.toThrow("REDIRECT:/dashboard");
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "a@b.in", password: "x" });
  });
  it("honours a safe next and ignores an unsafe one", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: null });
    await expect(login({ email: "a@b.in", password: "x" }, "/invoices")).rejects.toThrow("REDIRECT:/invoices");
    await expect(login({ email: "a@b.in", password: "x" }, "//evil.com")).rejects.toThrow("REDIRECT:/dashboard");
  });
  it("tells unverified users to verify, and hides whether an account exists otherwise", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { code: "email_not_confirmed" } });
    expect(await login({ email: "a@b.in", password: "x" })).toMatchObject({ ok: false, field: "unverified" });
    auth.signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } });
    expect(await login({ email: "a@b.in", password: "x" })).toEqual({ ok: false, error: "Incorrect email or password." });
  });
});

describe("resend, reset and social", () => {
  it("resend uses the same callback and reports rate limits", async () => {
    auth.resend.mockResolvedValue({ error: null });
    expect(await resendVerification("A@B.in")).toEqual({ ok: true });
    expect(auth.resend.mock.calls[0][0]).toMatchObject({ type: "signup", email: "a@b.in", options: { emailRedirectTo: "https://app.paprnow.in/auth/callback?next=/account/onboarding" } });
    auth.resend.mockResolvedValue({ error: { code: "over_email_send_rate_limit" } });
    expect(await resendVerification("a@b.in")).toMatchObject({ ok: false });
  });
  it("password reset points the link at the new-password page and answers the same for any address", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    expect(await requestPasswordReset({ email: "a@b.in" })).toEqual({ ok: true });
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("a@b.in", { redirectTo: "https://app.paprnow.in/auth/callback?next=/reset-password" });
    auth.resetPasswordForEmail.mockResolvedValue({ error: { code: "user_not_found" } });
    expect(await requestPasswordReset({ email: "nobody@b.in" })).toEqual({ ok: true });
  });
  it("new password needs a valid reset session and the policy", async () => {
    auth.getUser.mockResolvedValue({ data: { user: null } });
    expect(await updatePassword({ password: "Str0ngPassword", confirm: "Str0ngPassword" })).toMatchObject({ ok: false });
    expect(auth.updateUser).not.toHaveBeenCalled();
    auth.getUser.mockResolvedValue({ data: { user: { id: "u" } } });
    expect(await updatePassword({ password: "weak", confirm: "weak" })).toMatchObject({ ok: false });
    auth.updateUser.mockResolvedValue({ error: null });
    await expect(updatePassword({ password: "Str0ngPassword", confirm: "Str0ngPassword" })).rejects.toThrow("REDIRECT:/login?reset=done");
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "global" }); // signed out everywhere, this browser included
  });
  it("social sign-in sends people back to the app callback with the LinkedIn / Azure ids", async () => {
    auth.signInWithOAuth.mockResolvedValue({ data: { url: "https://x.supabase.co/auth/v1/authorize?provider=x" }, error: null });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status: 302 }));
    expect(await signInWithProvider("linkedin", "/invoices")).toMatchObject({ ok: true });
    expect(auth.signInWithOAuth.mock.calls[0][0]).toMatchObject({ provider: "linkedin_oidc", options: { redirectTo: "https://app.paprnow.in/auth/callback?next=%2Finvoices" } });
    await signInWithProvider("microsoft");
    expect(auth.signInWithOAuth.mock.calls[1][0].provider).toBe("azure");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status: 400 }));
    const off = await signInWithProvider("google");
    expect(off.ok === false && off.error).toContain("isn’t switched on");
    vi.unstubAllGlobals();
  });
});

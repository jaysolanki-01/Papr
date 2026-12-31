import { describe, expect, it } from "vitest";
import { sessionCookieOptions } from "./cookie-options";
import { safeAppPath } from "./safe-path";

describe("session cookie options (shared between www and app)", () => {
  it("shares the cookie across paprnow.in subdomains, secure", () => {
    for (const host of ["www.paprnow.in", "app.paprnow.in", "paprnow.in", "WWW.PAPRNOW.IN:443"]) {
      expect(sessionCookieOptions(host)).toEqual({ path: "/", sameSite: "lax", domain: ".paprnow.in", secure: true });
    }
  });
  it("keeps everything else host-only, so previews and localhost can never widen the cookie", () => {
    for (const host of ["localhost:3000", "127.0.0.1", "papr-abc-team.vercel.app", "evilpaprnow.in", "paprnow.in.evil.com", "www.paprnow.in.evil.com", null, undefined, ""]) {
      const o = sessionCookieOptions(host as string);
      expect(o.domain).toBeUndefined();
      expect(o.secure).toBeUndefined();
      expect(o.sameSite).toBe("lax");
    }
  });
});

describe("safeAppPath (no open redirects)", () => {
  it("allows ordinary app paths, with query strings", () => {
    expect(safeAppPath("/invoices")).toBe("/invoices");
    expect(safeAppPath("/invoices/123?tab=payments&x=1#top")).toBe("/invoices/123?tab=payments&x=1#top");
    expect(safeAppPath("/")).toBe("/");
  });
  it("refuses anything that could leave the site", () => {
    const bad = ["//evil.com", "/\\evil.com", "https://evil.com", "http://evil.com", "javascript:alert(1)", "evil.com", "", "/%2f/evil.com", "/%5cevil.com", "/a\nb", "/a\r\nSet-Cookie:x=1", "/%0d%0a", "/a\\b", "/%E0%A4%A"];
    for (const b of bad) expect(safeAppPath(b)).toBe("/dashboard");
    expect(safeAppPath(undefined)).toBe("/dashboard");
    expect(safeAppPath(["/a"])).toBe("/dashboard");
    expect(safeAppPath(null)).toBe("/dashboard");
  });
  it("caps the length", () => {
    expect(safeAppPath("/" + "a".repeat(600))).toBe("/dashboard");
    expect(safeAppPath("/" + "a".repeat(500))).toHaveLength(501);
  });
  it("never returns to a sign-in page", () => {
    for (const p of ["/login", "/login?next=/x", "/signup", "/verify-email", "/forgot-password", "/reset-password", "/auth/callback?code=1"]) expect(safeAppPath(p)).toBe("/dashboard");
    expect(safeAppPath("/loginhistory")).toBe("/loginhistory");
  });
  it("uses the fallback you give it", () => {
    expect(safeAppPath("//x", "/onboarding")).toBe("/onboarding");
  });
});

import { loginUrl } from "@/config/auth";
describe("loginUrl", () => {
  it("is a path on the same site and carries the wanted page", () => {
    expect(loginUrl()).toBe("/login");
    expect(loginUrl("/invoices?tab=open")).toBe("/login?next=%2Finvoices%3Ftab%3Dopen");
    expect(loginUrl(undefined, "session")).toBe("/login?reason=session");
    expect(loginUrl("/dashboard")).toBe("/login");
  });
});

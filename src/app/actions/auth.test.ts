import { beforeEach, describe, expect, it, vi } from "vitest";

const signOutMock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { signOut: signOutMock } }) }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`REDIRECT:${to}`); } }));

import { signOut } from "./auth";

beforeEach(() => signOutMock.mockReset().mockResolvedValue({ error: null }));

describe("signOut", () => {
  it("ends the session on the server, then goes to the website sign-in", async () => {
    await expect(signOut()).rejects.toThrow("REDIRECT:https://www.paprnow.in/login");
    expect(signOutMock).toHaveBeenCalledTimes(1);
  });
});

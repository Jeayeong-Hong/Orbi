import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ signIn: vi.fn(), signUp: vi.fn(), signOut: vi.fn(), verify: vi.fn(), exchange: vi.fn(), upsert: vi.fn(), requireUser: vi.fn(), from: vi.fn(), config: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`REDIRECT:${url}`); } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/layers/shared/config", () => ({ getSupabaseConfig: mocks.config }));
vi.mock("@/layers/shared/api/index.server", () => ({
  requireUser: mocks.requireUser,
  createServerSupabaseClient: vi.fn(),
  createWritableSupabaseClient: async () => ({ auth: { signInWithPassword: mocks.signIn, signUp: mocks.signUp, signOut: mocks.signOut, verifyOtp: mocks.verify, exchangeCodeForSession: mocks.exchange }, from: mocks.from }),
}));
import { login, signup, logout, saveProfile, confirmEmail } from "@/layers/_pages/auth/index.server";

function credentials() { const form = new FormData(); form.set("email", "person@example.test"); form.set("password", "password123"); return form; }

describe("auth server entries (SDK mocked)", () => {
  beforeEach(() => {
    mocks.config.mockReturnValue({});
    mocks.requireUser.mockResolvedValue({ id: "verified-owner" });
    for (const method of [mocks.signIn, mocks.signUp, mocks.signOut, mocks.verify, mocks.exchange, mocks.upsert]) method.mockResolvedValue({ error: null });
    mocks.from.mockReturnValue({ upsert: mocks.upsert });
  });
  it("rejects invalid input before contacting auth", async () => {
    await expect(login(new FormData())).rejects.toThrow("REDIRECT:/login?status=invalid");
    expect(mocks.signIn).not.toHaveBeenCalled();
  });
  it("fails closed without configuration", async () => {
    mocks.config.mockReturnValue(null);
    await expect(login(credentials())).rejects.toThrow("status=unavailable");
    expect(mocks.signIn).not.toHaveBeenCalled();
  });
  it("never follows client-supplied destinations", async () => {
    const form = credentials(); form.set("next", "https://evil.example");
    await expect(login(form)).rejects.toThrow("REDIRECT:/account");
  });
  it("returns generic failure without leaking SDK text", async () => {
    mocks.signIn.mockResolvedValue({ error: { message: "sensitive upstream detail" } });
    await expect(login(credentials())).rejects.toThrow("REDIRECT:/login?status=failed");
  });
  it("asks for email confirmation after signup", async () => {
    await expect(signup(credentials())).rejects.toThrow("status=check-email");
    expect(mocks.signUp).toHaveBeenCalledWith({ email: "person@example.test", password: "password123" });
  });
  it("checks identity before logout or profile writes", async () => {
    mocks.requireUser.mockRejectedValue(new Error("Authentication required"));
    await expect(logout()).rejects.toThrow("Authentication required");
    await expect(saveProfile(new FormData())).rejects.toThrow("Authentication required");
    expect(mocks.signOut).not.toHaveBeenCalled(); expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("preserves logout failure on the protected page", async () => {
    mocks.signOut.mockResolvedValue({ error: {} });
    await expect(logout()).rejects.toThrow("status=logout-failed");
  });
  it("writes only verified ownership", async () => {
    const form = new FormData(); form.set("display_name", "Owner"); form.set("timezone", "UTC"); form.set("user_id", "victim");
    await expect(saveProfile(form)).rejects.toThrow("status=saved");
    expect(mocks.upsert).toHaveBeenCalledWith({ display_name: "Owner", timezone: "UTC", user_id: "verified-owner" }, { onConflict: "user_id" });
  });
  it("rejects confirmation types other than email", async () => {
    await expect(confirmEmail(new Request("http://localhost/auth/confirm?token_hash=abc&type=recovery"))).rejects.toThrow("status=confirmation-failed");
    expect(mocks.verify).not.toHaveBeenCalled();
  });
  it("exchanges default-email PKCE codes without accepting a redirect destination", async () => {
    await expect(confirmEmail(new Request("http://localhost/auth/confirm?code=once&next=https://evil.example"))).rejects.toThrow("REDIRECT:/account");
    expect(mocks.exchange).toHaveBeenCalledWith("once");
    expect(mocks.verify).not.toHaveBeenCalled();
  });
  it("rejects expired PKCE codes and ambiguous confirmation inputs", async () => {
    mocks.exchange.mockResolvedValue({ error: {} });
    await expect(confirmEmail(new Request("http://localhost/auth/confirm?code=expired"))).rejects.toThrow("status=confirmation-failed");
    mocks.exchange.mockClear();
    await expect(confirmEmail(new Request("http://localhost/auth/confirm?code=once&token_hash=hash&type=email"))).rejects.toThrow("status=confirmation-failed");
    expect(mocks.exchange).not.toHaveBeenCalled();
  });
  it("verifies the hash and ignores arbitrary redirect URLs", async () => {
    await expect(confirmEmail(new Request("http://localhost/auth/confirm?token_hash=abc&type=email&next=https://evil.example"))).rejects.toThrow("REDIRECT:/account");
    expect(mocks.verify).toHaveBeenCalledWith({ token_hash: "abc", type: "email" });
    mocks.verify.mockResolvedValue({ error: {} });
    await expect(confirmEmail(new Request("http://localhost/auth/confirm?token_hash=abc&type=email"))).rejects.toThrow("status=confirmation-failed");
  });
});

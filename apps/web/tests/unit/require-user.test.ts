import { beforeEach, describe, expect, it, vi } from "vitest";

const { getClaims, createClient } = vi.hoisted(() => ({ getClaims: vi.fn(), createClient: vi.fn() }));
vi.mock("@/layers/shared/api/supabase/server", () => ({ createServerSupabaseClient: createClient }));
import { requireUser } from "@/layers/shared/api/index.server";

describe("server authentication boundary", () => {
  beforeEach(() => {
    createClient.mockResolvedValue({ auth: { getClaims } });
  });

  it("returns only the verified subject", async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: "owner-id", user_metadata: { user_id: "attacker-id" } } }, error: null });
    await expect(requireUser()).resolves.toEqual({ id: "owner-id" });
  });

  it.each([
    { data: null, error: null },
    { data: { claims: {} }, error: null },
    { data: { claims: { sub: "" } }, error: null },
    { data: { claims: { sub: "forged-id" } }, error: new Error("Invalid signature") },
  ])("rejects missing or unverified identity", async (result) => {
    getClaims.mockResolvedValue(result);
    await expect(requireUser()).rejects.toThrow("Authentication required");
  });

  it("fails closed when Supabase is not configured", async () => {
    createClient.mockRejectedValue(new Error("Supabase is not configured"));
    await expect(requireUser()).rejects.toThrow("Supabase is not configured");
  });
});

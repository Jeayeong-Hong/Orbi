import { describe, expect, it } from "vitest";
import { getSupabaseConfig } from "@/layers/shared/config";

describe("Supabase configuration boundary", () => {
  it("allows an unconfigured public app", () => {
    expect(getSupabaseConfig({})).toBeNull();
    expect(getSupabaseConfig({ url: "  ", publishableKey: "" })).toBeNull();
  });

  it("rejects partial configuration instead of silently disabling auth", () => {
    expect(() => getSupabaseConfig({ url: "https://example.supabase.co" })).toThrow();
    expect(() => getSupabaseConfig({ publishableKey: "sb_publishable_test" })).toThrow();
  });

  it.each(["not-a-url", "javascript:alert(1)", "ftp://example.com", "http://example.com", "https://user:pass@example.com", "https://example.com?token=test"])("rejects an unsafe project URL: %s", (url) => {
    expect(() => getSupabaseConfig({ url, publishableKey: "sb_publishable_test" })).toThrow();
  });

  it("returns validated and trimmed configuration", () => {
    expect(getSupabaseConfig({ url: " https://example.supabase.co/ ", publishableKey: " sb_publishable_test " })).toEqual({ url: "https://example.supabase.co", publishableKey: "sb_publishable_test" });
  });

  it("permits local Supabase over HTTP", () => {
    expect(getSupabaseConfig({ url: "http://127.0.0.1:54321", publishableKey: "sb_publishable_test" })).toEqual({ url: "http://127.0.0.1:54321", publishableKey: "sb_publishable_test" });
  });

  it("rejects secret keys before they can reach browser clients", () => {
    expect(() => getSupabaseConfig({ url: "https://example.supabase.co", publishableKey: "sb_secret_test" })).toThrow();
    expect(() => getSupabaseConfig({ url: "https://example.supabase.co", publishableKey: "arbitrary-key" })).toThrow();
  });
});

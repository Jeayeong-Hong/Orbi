import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { CookieMethodsServer } from "@supabase/ssr";

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@supabase/ssr", () => ({ createServerClient: createClient }));
import { refreshSession } from "@/layers/shared/api/index.server";

describe("proxy session refresh", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  });

  it("keeps the public start available without configuration", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    const response = await refreshSession(new NextRequest("http://localhost:3000"));
    expect(response.status).toBe(200);
    expect(response.cookies.getAll()).toEqual([]);
  });

  it("forwards refreshed cookies and preserves cache headers across multiple SDK writes", async () => {
    createClient.mockImplementation((_url: string, _key: string, { cookies }: { cookies: CookieMethodsServer }) => ({
      auth: { getClaims: async () => {
        await cookies.setAll?.([{ name: "sb-session", value: "refreshed", options: { httpOnly: true, path: "/", sameSite: "lax" } }], { "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0", Expires: "0", Pragma: "no-cache" });
        await cookies.setAll?.([{ name: "sb-verifier", value: "", options: { path: "/", maxAge: 0 } }], {});
        return { data: null, error: null };
      } }
    }));
    const request = new NextRequest("http://localhost:3000");
    const response = await refreshSession(request);
    expect(request.cookies.get("sb-session")?.value).toBe("refreshed");
    expect(response.cookies.get("sb-session")?.value).toBe("refreshed");
    expect(response.cookies.get("sb-session")?.httpOnly).toBe(true);
    expect(response.cookies.get("sb-verifier")?.maxAge).toBe(0);
    expect(response.headers.get("x-middleware-request-cookie")).toContain("sb-session=refreshed");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("pragma")).toBe("no-cache");
    expect(response.headers.get("expires")).toBe("0");
  });

  it("disables shared caching even when there is no token refresh", async () => {
    createClient.mockReturnValue({ auth: { getClaims: async () => ({ data: null, error: null }) } });
    const response = await refreshSession(new NextRequest("http://localhost:3000"));
    expect(response.headers.get("cache-control")).toContain("private");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
});

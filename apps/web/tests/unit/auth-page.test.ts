import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("@/layers/shared/config", () => ({ getSupabaseConfig: () => ({}) }));
vi.mock("@/layers/_pages/auth/api/actions", () => ({ login: vi.fn(), signup: vi.fn(), logout: vi.fn(), saveProfile: vi.fn() }));
vi.mock("@/layers/_pages/auth/api/server", () => ({ getAccount: vi.fn() }));
vi.mock("@/layers/_pages/auth/ui/submit-button", () => ({ SubmitButton: () => createElement("button", null, "Submit") }));
import { AuthPage } from "@/layers/_pages/auth";

it.each(["__proto__", "constructor", "toString", "unknown"])("ignores unrecognized status properties: %s", async (status) => {
  const page = await AuthPage({ mode: "login", status });
  expect(() => renderToStaticMarkup(page)).not.toThrow();
  expect(renderToStaticMarkup(page)).not.toContain('role="status"');
});

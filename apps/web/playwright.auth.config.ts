import { defineConfig, devices } from "@playwright/test";

// Opt-in local-only suite. No hosted project or privileged key is accepted.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (url !== "http://127.0.0.1:54321" || !key?.startsWith("sb_publishable_")) {
  throw new Error("Live Auth tests require the disposable local stack URL and its publishable key.");
}

export default defineConfig({
  testDir: "./tests/auth-live", workers: 1, retries: 0, timeout: 150_000,
  use: { baseURL: "http://127.0.0.1:3000", trace: "off", screenshot: "off", video: "off" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: "node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000",
    url: "http://127.0.0.1:3000", reuseExistingServer: false,
    env: { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key },
  },
});

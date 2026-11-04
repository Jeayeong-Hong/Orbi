import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "@/layers/shared/config";

/** Request-scoped, read-only RSC client. Proxy owns token refresh and response cookies. */
export async function createServerSupabaseClient() {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Supabase is not configured");
  const store = await cookies();
  return createServerClient(config.url, config.publishableKey, {
    cookies: { getAll: () => store.getAll() },
  });
}

/** Only call from a Server Action or Route Handler, where cookie writes are legal. */
export async function createWritableSupabaseClient() {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Supabase is not configured");
  const store = await cookies();
  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(updates) {
        for (const { name, value, options } of updates) store.set(name, value, options);
      },
    },
  });
}

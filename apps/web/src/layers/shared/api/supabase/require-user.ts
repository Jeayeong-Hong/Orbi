import "server-only";
import { createServerSupabaseClient } from "./server";

export async function requireUser(): Promise<{ id: string }> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || typeof data?.claims.sub !== "string" || !data.claims.sub) {
    throw new Error("Authentication required");
  }
  return { id: data.claims.sub };
}

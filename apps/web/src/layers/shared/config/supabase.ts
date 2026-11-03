type SupabaseConfigInput = { url?: string; publishableKey?: string };
type SupabaseConfig = { url: string; publishableKey: string };

export function getSupabaseConfig(input: SupabaseConfigInput = {
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
}): SupabaseConfig | null {
  const url = input.url?.trim();
  const publishableKey = input.publishableKey?.trim();
  if (!url && !publishableKey) return null;
  if (!url || !publishableKey) throw new Error("Set both Supabase public environment variables.");

  let projectUrl: URL;
  try {
    projectUrl = new URL(url);
  } catch {
    throw new Error("Supabase project URL is invalid.");
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(projectUrl.hostname);
  if ((projectUrl.protocol !== "https:" && !(local && projectUrl.protocol === "http:")) || projectUrl.username || projectUrl.password || projectUrl.search || projectUrl.hash || projectUrl.pathname !== "/") {
    throw new Error("Use the HTTPS Supabase project origin, or a local HTTP origin.");
  }
  // New projects use publishable keys. Never accept a privileged secret or legacy JWT here.
  if (!publishableKey.startsWith("sb_publishable_")) {
    throw new Error("Use a Supabase publishable key, never a secret or service role key.");
  }
  return { url: projectUrl.origin, publishableKey };
}

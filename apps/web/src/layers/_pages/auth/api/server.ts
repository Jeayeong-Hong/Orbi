import "server-only";
import { redirect } from "next/navigation";
import { createServerSupabaseClient, createWritableSupabaseClient, requireUser } from "@/layers/shared/api/index.server";
import { getSupabaseConfig } from "@/layers/shared/config";

export async function confirmEmail(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const token_hash = url.searchParams.get("token_hash");
  const validCode = Boolean(code && code.length <= 2048 && !token_hash && !url.searchParams.has("type"));
  const validHash = Boolean(!code && token_hash && token_hash.length <= 2048 && url.searchParams.get("type") === "email");
  if ((!validCode && !validHash) || !getSupabaseConfig()) redirect("/login?status=confirmation-failed");
  const client = await createWritableSupabaseClient();
  // Default Supabase confirmation email uses PKCE; exchange requires the browser's verifier cookie.
  const { error } = validCode && code
    ? await client.auth.exchangeCodeForSession(code)
    : await client.auth.verifyOtp({ token_hash: token_hash!, type: "email" });
  if (error) redirect("/login?status=confirmation-failed");
  redirect("/account");
}

export async function getAccount() {
  if (!getSupabaseConfig()) redirect("/login?status=unavailable");
  let user;
  try { user = await requireUser(); } catch { redirect("/login?status=required"); }
  const client = await createServerSupabaseClient();
  const { data, error } = await client.from("profiles").select("display_name, timezone").eq("user_id", user.id).maybeSingle();
  return { profile: data as { display_name: string; timezone: string } | null, failed: Boolean(error) };
}

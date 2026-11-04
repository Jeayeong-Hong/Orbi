"use server";

import "server-only";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createWritableSupabaseClient, requireUser } from "@/layers/shared/api/index.server";
import { getSupabaseConfig } from "@/layers/shared/config";
import { parseCredentials, parseProfile } from "../model/input";

export async function login(form: FormData) {
  const input = parseCredentials(form);
  if (!input) redirect("/login?status=invalid");
  if (!getSupabaseConfig()) redirect("/login?status=unavailable");
  const client = await createWritableSupabaseClient();
  const { error } = await client.auth.signInWithPassword(input);
  if (error) redirect("/login?status=failed");
  revalidatePath("/", "layout");
  redirect("/account");
}

export async function signup(form: FormData) {
  const input = parseCredentials(form);
  if (!input) redirect("/signup?status=invalid");
  if (!getSupabaseConfig()) redirect("/signup?status=unavailable");
  const client = await createWritableSupabaseClient();
  const { error } = await client.auth.signUp(input);
  // Never expose SDK messages or reveal whether an address already exists.
  if (error) redirect("/signup?status=failed");
  redirect("/login?status=check-email");
}

export async function logout() {
  await requireUser();
  const client = await createWritableSupabaseClient();
  const { error } = await client.auth.signOut();
  if (error) redirect("/account?status=logout-failed");
  revalidatePath("/", "layout");
  redirect("/login?status=signed-out");
}

export async function saveProfile(form: FormData) {
  const user = await requireUser();
  const input = parseProfile(form);
  if (!input) redirect("/account?status=invalid");
  const client = await createWritableSupabaseClient();
  const { error } = await client.from("profiles").upsert({ ...input, user_id: user.id }, { onConflict: "user_id" });
  if (error) redirect("/account?status=save-failed");
  revalidatePath("/account");
  redirect("/account?status=saved");
}

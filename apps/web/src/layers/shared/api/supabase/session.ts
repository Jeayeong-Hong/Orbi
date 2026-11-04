import "server-only";
import { createServerClient, type SetAllCookies } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "@/layers/shared/config";

export async function refreshSession(request: NextRequest) {
  const config = getSupabaseConfig();
  if (!config) {
    const response = NextResponse.next({ request });
    if (/^\/(login|signup|account|auth)(\/|$)/.test(request.nextUrl.pathname)) response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  }

  const updates: Parameters<SetAllCookies>[0] = [];
  const responseHeaders = new Headers({ "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" });
  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookies, headers) {
        for (const { name, value } of cookies) request.cookies.set(name, value);
        updates.push(...cookies);
        for (const [key, value] of Object.entries(headers)) responseHeaders.set(key, value);
      },
    },
  });
  // Refresh before creating a response. Protected consumers separately call requireUser().
  await supabase.auth.getClaims();
  const response = NextResponse.next({ request });
  for (const { name, value, options } of updates) response.cookies.set(name, value, options);
  responseHeaders.forEach((value, key) => response.headers.set(key, value));
  return response;
}

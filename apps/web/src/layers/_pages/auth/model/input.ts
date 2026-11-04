export function parseCredentials(form: FormData) {
  const email = form.get("email");
  const password = form.get("password");
  if (typeof email !== "string" || typeof password !== "string") return null;
  const normalized = email.trim();
  if (normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) || password.length < 8 || password.length > 128) return null;
  return { email: normalized, password };
}

export function parseProfile(form: FormData) {
  const name = form.get("display_name");
  const timezone = form.get("timezone");
  if (typeof name !== "string" || typeof timezone !== "string") return null;
  const display_name = name.trim();
  if (!display_name || [...display_name].length > 80 || /\p{Cc}/u.test(display_name) || timezone.length > 100) return null;
  try { new Intl.DateTimeFormat("en", { timeZone: timezone }); } catch { return null; }
  return { display_name, timezone };
}

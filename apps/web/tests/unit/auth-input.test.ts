import { describe, expect, it } from "vitest";
import { parseCredentials, parseProfile } from "@/layers/_pages/auth/model/input";

describe("untrusted auth inputs", () => {
  it("normalizes email but preserves the exact password", () => {
    const form = new FormData();
    form.set("email", " person@example.test ");
    form.set("password", " password123 ");
    expect(parseCredentials(form)).toEqual({ email: "person@example.test", password: " password123 " });
  });
  it.each(["bad", "", "a@b", "a\nb@example.test"])("rejects invalid emails: %s", (email) => {
    const form = new FormData(); form.set("email", email); form.set("password", "password123");
    expect(parseCredentials(form)).toBeNull();
  });
  it("rejects short passwords and file values", () => {
    const form = new FormData(); form.set("email", "a@example.test"); form.set("password", "short");
    expect(parseCredentials(form)).toBeNull();
    form.set("password", new Blob(["password123"]));
    expect(parseCredentials(form)).toBeNull();
  });
  it("validates profile fields and ignores supplied ownership", () => {
    const form = new FormData(); form.set("display_name", " Orbi "); form.set("timezone", "Asia/Seoul"); form.set("user_id", "other");
    expect(parseProfile(form)).toEqual({ display_name: "Orbi", timezone: "Asia/Seoul" });
    form.set("timezone", "Invalid/Zone"); expect(parseProfile(form)).toBeNull();
    form.set("timezone", "UTC"); form.set("display_name", "\n"); expect(parseProfile(form)).toBeNull();
  });
});

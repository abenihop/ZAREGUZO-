"use server";

import { cookies } from "next/headers";
import { isLocale, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from "./config";
import { createClient } from "@/lib/supabase/server";

/** Saves the language in a cookie and, if signed in, on the user's profile (used for emails too). */
export async function setLanguage(locale: string) {
  if (!isLocale(locale)) return { ok: false as const };

  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (userId) {
      await supabase.from("users").update({ preferred_language: locale }).eq("id", userId);
    }
  } catch {
    // Supabase not configured or signed out: the cookie alone is enough.
  }
  return { ok: true as const };
}

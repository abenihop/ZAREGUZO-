"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { COUNTRIES } from "@/lib/countries";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from "@/lib/i18n/config";

const schema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.union([z.literal(""), z.string().trim().min(6).max(30).regex(/^\+?[0-9 ()-]+$/)]),
  country: z.union([z.literal(""), z.enum(COUNTRIES.map((c) => c[0]) as [string, ...string[]])]),
  language: z.enum(["en", "am"]),
  avatarUrl: z.union([z.literal(""), z.url().max(500)]),
});

export type ProfileResult = { ok: true; languageChanged: boolean } | { ok: false; error: "invalid" | "phone_taken" | "photo" | "generic"; field?: string };

/** Members edit their own name, phone, country, language and photo. Role, ID and account status stay out of reach (database guard). */
export async function updateProfile(input: z.input<typeof schema>): Promise<ProfileResult> {
  const p = schema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid", field: String(p.error.issues[0]?.path[0] ?? "") };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "generic" };
  const uid = auth.user.id;
  const { data: before } = await supabase.from("users").select("full_name, phone, country, preferred_language, avatar_url").eq("id", uid).single();
  if (!before) return { ok: false, error: "generic" };
  const d = p.data;
  if (d.avatarUrl && !d.avatarUrl.includes(`/storage/v1/object/public/avatars/${uid}/`)) return { ok: false, error: "photo" };

  const next = {
    full_name: d.fullName,
    phone: d.phone ? d.phone.replace(/\s+/g, " ") : null,
    country: d.country || null,
    preferred_language: d.language,
    avatar_url: d.avatarUrl || null,
  };
  const { error } = await supabase.from("users").update(next).eq("id", uid);
  if (error) {
    if (error.code === "23505" && /phone/.test(error.message)) return { ok: false, error: "phone_taken", field: "phone" };
    return { ok: false, error: error.message.includes("own folder") ? "photo" : "generic" };
  }

  // The old photo file goes once it's replaced or removed.
  const oldPath = before.avatar_url?.split("/storage/v1/object/public/avatars/")[1];
  if (oldPath && before.avatar_url !== next.avatar_url && oldPath.startsWith(`${uid}/`)) {
    await supabase.storage.from("avatars").remove([oldPath]).then(() => undefined, () => undefined);
  }

  const changed = (Object.keys(next) as (keyof typeof next)[]).filter((k) => (before[k] ?? null) !== next[k]);
  if (changed.length) {
    await createAdminClient()
      .from("audit_log")
      .insert({
        entity_type: "user",
        entity_id: uid,
        action: "profile_updated",
        performed_by: uid,
        metadata: { changed, ...(changed.includes("full_name") ? { previous_name: before.full_name, new_name: next.full_name } : {}) },
      })
      .then(() => undefined, () => undefined);
  }

  // The site follows the saved language straight away.
  const languageChanged = before.preferred_language !== d.language;
  {
    (await cookies()).set(LOCALE_COOKIE, d.language, { path: "/", maxAge: LOCALE_COOKIE_MAX_AGE, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  }
  revalidatePath("/", "layout");
  return { ok: true, languageChanged };
}

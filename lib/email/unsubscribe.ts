import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRow } from "@/types/database";
import { EMAIL_CATEGORIES, isCategory, verifyUnsubscribe, type EmailCategory } from "./preferences";

/** Turns one kind of email off for the member named in a signed link. */
export async function applyUnsubscribe(u: unknown, c: unknown, s: unknown): Promise<EmailCategory | null> {
  if (typeof u !== "string" || !/^[0-9a-f-]{36}$/i.test(u) || !isCategory(c) || typeof s !== "string" || !verifyUnsubscribe(u, c, s)) return null;
  const admin = createAdminClient();
  const { error } = await admin.from("users").update({ [EMAIL_CATEGORIES[c]]: false } as Partial<Pick<UserRow, (typeof EMAIL_CATEGORIES)[EmailCategory]>>).eq("id", u);
  if (error) return null;
  await admin.from("audit_log").insert({ entity_type: "user", entity_id: u, action: "email_unsubscribed", performed_by: u, metadata: { category: c } }).then(() => undefined, () => undefined);
  return c;
}

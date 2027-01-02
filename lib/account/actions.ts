"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/auth/session";
import { sendEmail } from "@/lib/email";

export type DeleteResult = { ok: true } | { ok: false; error: "signed_out" | "email_mismatch" | "blocked" | "staff" | "generic" };

/**
 * Deletes (anonymises) the signed-in member's account after they type their
 * email to confirm. The database refuses while bookings are in progress.
 */
export async function deleteMyAccount(confirmEmail: string): Promise<DeleteResult> {
  const user = await getCurrentUser();
  if (!user?.profile) return { ok: false, error: "signed_out" };
  const email = user.profile.email;
  if (confirmEmail.trim().toLowerCase() !== email.toLowerCase()) return { ok: false, error: "email_mismatch" };
  if (user.profile.role === "admin" || user.profile.role === "hub_staff") return { ok: false, error: "staff" };

  const admin = createAdminClient();
  const { data: files, error } = await admin.rpc("delete_account", { p_user: user.id });
  if (error) {
    if (error.message.includes("Finish your bookings")) return { ok: false, error: "blocked" };
    if (error.message.includes("Staff")) return { ok: false, error: "staff" };
    console.error("[account] delete failed", error.message);
    return { ok: false, error: "generic" };
  }

  // Phones stop getting notifications.
  await admin.from("push_subscriptions").delete().eq("user_id", user.id);

  // Profile photo: the file and the link go.
  const { data: photos } = await admin.storage.from("avatars").list(user.id, { limit: 100 });
  if (photos?.length) await admin.storage.from("avatars").remove(photos.map((f) => `${user.id}/${f.name}`)).catch(() => undefined);
  await admin.from("users").update({ avatar_url: null }).eq("id", user.id);

  // Goodbye email to the address they used (sent before it is replaced).
  await sendEmail({
    template: "account_deleted",
    to: email,
    locale: user.profile.preferred_language === "am" ? "am" : "en",
    data: { name: (user.profile.full_name || "").split(" ")[0] || email.split("@")[0] },
  }).catch(() => undefined);

  // Block the login itself and drop personal details held by Supabase Auth.
  await admin.auth.admin
    .updateUserById(user.id, {
      email: `deleted+${user.id}@deleted.zareguzo.site`,
      phone: undefined,
      user_metadata: {},
      ban_duration: "876000h",
    })
    .catch((e: unknown) => console.error("[account] auth update failed", e));

  // Remove ID documents, selfies and photos of unbooked items from storage.
  const f = (files ?? {}) as { kyc?: string[]; selfies?: string[]; items?: string[] };
  await Promise.all([
    f.kyc?.length ? admin.storage.from("kyc-documents").remove(f.kyc) : null,
    f.selfies?.length ? admin.storage.from("kyc-selfies").remove(f.selfies) : null,
    f.items?.length ? admin.storage.from("item-photos").remove(f.items.map((u) => u.split("/item-photos/")[1] ?? u)) : null,
  ]).catch((e) => console.error("[account] storage cleanup failed", e));

  const supabase = await createClient();
  await supabase.auth.signOut().catch(() => undefined);
  return { ok: true };
}

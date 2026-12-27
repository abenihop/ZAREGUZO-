"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";

/** Follow or unfollow a traveller (followers get an email when they post a trip). */
export async function setFollow(travellerId: string, follow: boolean): Promise<{ ok: boolean; error?: string }> {
  if (!z.guid().safeParse(travellerId).success) return { ok: false, error: "invalid" };
  const user = await getCurrentUser();
  if (!user?.profile || user.profile.account_status !== "active") return { ok: false, error: "login" };
  if (user.id === travellerId) return { ok: false, error: "self" };
  const supabase = await createClient();
  const { error } = follow
    ? await supabase.from("traveller_follows").upsert({ follower_id: user.id, traveller_id: travellerId }, { onConflict: "follower_id,traveller_id", ignoreDuplicates: true })
    : await supabase.from("traveller_follows").delete().eq("follower_id", user.id).eq("traveller_id", travellerId);
  if (error) return { ok: false, error: error.message.includes("50") ? "limit" : "failed" };
  revalidatePath(`/travellers/${travellerId}`);
  revalidatePath("/dashboard/saved");
  return { ok: true };
}

/** Remove a saved recipient. */
export async function deleteSavedRecipient(id: string): Promise<{ ok: boolean }> {
  if (!z.guid().safeParse(id).success) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("saved_recipients").delete().eq("id", id);
  revalidatePath("/dashboard/saved");
  return { ok: !error };
}

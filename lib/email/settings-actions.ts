"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";

export type EmailSettings = { email_route_alerts: boolean; email_chat_reminders: boolean; email_news: boolean; email_admin_summary?: boolean };

export async function saveEmailSettings(s: EmailSettings): Promise<{ ok: boolean }> {
  const user = await getCurrentUser();
  if (!user?.profile) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase
    .from("users")
    .update({
      email_route_alerts: Boolean(s.email_route_alerts),
      email_chat_reminders: Boolean(s.email_chat_reminders),
      email_news: Boolean(s.email_news),
      ...(user.profile.role === "admin" && typeof s.email_admin_summary === "boolean" ? { email_admin_summary: s.email_admin_summary } : {}),
    })
    .eq("id", user.id);
  if (error) return { ok: false };
  revalidatePath("/dashboard/emails");
  return { ok: true };
}

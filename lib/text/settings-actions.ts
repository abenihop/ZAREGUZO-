"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { toE164 } from "./send";

const schema = z.object({ channel: z.enum(["off", "sms", "whatsapp"]), phone: z.string().trim().max(30) });

export async function saveTextSettings(input: { channel: "off" | "sms" | "whatsapp"; phone: string }): Promise<{ ok: boolean; error?: "phone" | "phoneTaken" | "generic" }> {
  const user = await getCurrentUser();
  if (!user?.profile || user.profile.account_status !== "active") return { ok: false, error: "generic" };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "generic" };
  const { channel } = parsed.data;
  const phone = parsed.data.phone ? toE164(parsed.data.phone) : null;
  if (channel !== "off" && !phone) return { ok: false, error: "phone" };
  if (parsed.data.phone && !phone) return { ok: false, error: "phone" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("users")
    .update({ text_reminders: channel, ...(phone ? { phone } : {}) })
    .eq("id", user.id);
  if (error) return { ok: false, error: error.code === "23505" ? "phoneTaken" : "generic" };
  revalidatePath("/dashboard/emails");
  return { ok: true };
}

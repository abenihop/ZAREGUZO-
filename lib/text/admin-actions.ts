"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { sendText } from "./send";

/** Admin: send the test text to a number, to check the provider. */
export async function sendTestText(input: { phone: string; channel: "sms" | "whatsapp" }) {
  const me = await requireRole("admin");
  const channel = input.channel === "whatsapp" ? "whatsapp" : "sms";
  const r = await sendText({ userId: me.id, template: "test", data: {}, force: { channel, phone: String(input.phone ?? "").slice(0, 30) } });
  revalidatePath("/admin/emails");
  return r;
}

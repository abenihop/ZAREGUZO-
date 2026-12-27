"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { notifyRecipient } from "./recipient-notify";

const schema = z.object({
  matchId: z.guid(),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(6).max(30).regex(/^[+0-9 ()-]+$/),
  email: z.union([z.literal(""), z.string().trim().email().max(200)]),
});

export type RecipientResult = { ok: true } | { ok: false; error: "invalid" | "locked" | "generic" };

export async function saveRecipient(input: z.input<typeof schema>): Promise<RecipientResult> {
  const p = schema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_match_recipient", {
    p_match: p.data.matchId,
    p_name: p.data.name,
    p_phone: p.data.phone,
    p_email: p.data.email || null,
  });
  if (error) return { ok: false, error: error.message.includes("no longer") ? "locked" : "generic" };
  after(() => notifyRecipient(p.data.matchId).catch(() => undefined));
  revalidatePath(`/dashboard/matches/${p.data.matchId}`);
  return { ok: true };
}

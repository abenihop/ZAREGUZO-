"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { CURRENCY_CODES } from "@/types/database";

export type PayoutResult = { ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

const schema = z.object({
  method: z.enum(["bank_transfer", "telebirr"]),
  currency: z.enum(CURRENCY_CODES),
  accountName: z.string().trim().min(2, "Enter the account holder's name").max(120),
  details: z.string().trim().min(3, "Enter the account details").max(600),
});

/** Saves where Zareguzo should send the signed-in user's earnings. */
export async function savePayoutDetails(input: z.input<typeof schema>): Promise<PayoutResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: parsed.error.flatten().fieldErrors };
  const user = await getCurrentUser();
  if (!user?.profile || user.profile.account_status !== "active") return { ok: false, error: "signed_out" };
  const supabase = await createClient();
  const { error } = await supabase.from("payout_details").upsert(
    {
      user_id: user.id,
      method: parsed.data.method,
      currency: parsed.data.currency,
      account_name: parsed.data.accountName,
      details: parsed.data.details,
    },
    { onConflict: "user_id" },
  );
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dashboard/payout");
  revalidatePath("/dashboard");
  return { ok: true };
}

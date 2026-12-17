import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";
import { sendEmail } from "@/lib/email";

/** Shared by the public form and the admin "reset password" button. */
export async function sendPasswordResetEmail(email: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
  if (error || !data.properties?.hashed_token) return false;

  const { data: profile } = await admin.from("users").select("id, full_name").eq("email", email).maybeSingle();
  const resetUrl =
    `${publicEnv.appUrl()}/auth/confirm?type=recovery&token_hash=${encodeURIComponent(data.properties.hashed_token)}` +
    `&next=${encodeURIComponent("/reset-password")}`;

  const result = await sendEmail({
    template: "password_reset",
    to: email,
    userId: profile?.id ?? data.user.id,
    data: { name: profile?.full_name || email, resetUrl },
  });
  return result.ok;
}

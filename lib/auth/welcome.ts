import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";

/**
 * Sends the welcome email once per account: after the confirmation link, or on
 * first log-in if the link could not start a session (another device, email app).
 */
export async function sendWelcomeOnce(userId: string) {
  try {
    const admin = createAdminClient();
    const { count } = await admin
      .from("email_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("template", "welcome")
      .eq("status", "sent");
    if (count) return;
    const { data: profile } = await admin.from("users").select("email, full_name").eq("id", userId).maybeSingle();
    if (!profile) return;
    await sendEmail({
      template: "welcome",
      to: profile.email,
      userId,
      data: { name: profile.full_name, dashboardUrl: `${publicEnv.appUrl()}/dashboard` },
    });
  } catch (err) {
    console.error("[auth/confirm] welcome email skipped:", err);
  }
}

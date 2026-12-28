"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveUserWithRole } from "@/lib/auth/session";
import { sendPasswordResetEmail } from "@/lib/auth/password-reset";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";

/**
 * Admin-only account management. Every action:
 *  1. re-checks that the caller is an active admin (hub staff are refused);
 *  2. requires a written reason;
 *  3. writes to audit_log with the admin as performed_by;
 *  4. emails the affected user where relevant.
 */
export type AdminActionResult = { ok: true } | { ok: false; error: string };

const BAN_FOREVER = "876000h"; // ~100 years; "none" lifts it
const reasonSchema = z.string().trim().min(5, "Please give a reason (at least 5 characters)").max(1000);
const uuidSchema = z.guid();

async function requireAdmin() {
  const admin = await getActiveUserWithRole("admin");
  if (!admin) throw new AdminError("Only administrators can do this.");
  return admin;
}

class AdminError extends Error {}

function fail(err: unknown): AdminActionResult {
  if (err instanceof AdminError) return { ok: false, error: err.message };
  if (err instanceof z.ZodError) return { ok: false, error: err.issues[0]?.message ?? "Invalid input" };
  if (err && typeof err === "object" && "message" in err) return { ok: false, error: String(err.message) };
  return { ok: false, error: "Something went wrong" };
}

/** Suspend (temporary) or ban (permanent). Blocks login at Supabase Auth AND all data access via RLS. */
export async function suspendUser(input: {
  userId: string;
  reason: string;
  status?: "suspended" | "banned";
}): Promise<AdminActionResult> {
  try {
    await requireAdmin();
    const userId = uuidSchema.parse(input.userId);
    const reason = reasonSchema.parse(input.reason);
    const status = input.status ?? "suspended";

    // Runs as the admin, so the audit log credits them.
    const supabase = await createClient();
    const { data: user, error } = await supabase.rpc("admin_set_account_status", {
      p_user_id: userId,
      p_status: status,
      p_reason: reason,
    });
    if (error) throw error;

    const { error: banError } = await createAdminClient().auth.admin.updateUserById(userId, {
      ban_duration: BAN_FOREVER,
    });
    if (banError) throw banError;

    await sendEmail({
      template: "account_suspended",
      to: user.email,
      userId,
      data: { name: user.full_name, reason },
    });
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function reactivateUser(input: { userId: string; reason: string }): Promise<AdminActionResult> {
  try {
    await requireAdmin();
    const userId = uuidSchema.parse(input.userId);
    const reason = reasonSchema.parse(input.reason);

    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_set_account_status", {
      p_user_id: userId,
      p_status: "active",
      p_reason: reason,
    });
    if (error) throw error;

    const { error: unbanError } = await createAdminClient().auth.admin.updateUserById(userId, { ban_duration: "none" });
    if (unbanError) throw unbanError;
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

/**
 * Sends the user a password-reset link (Supabase Auth recovery flow, branded
 * email via Resend). With `force`, they must set a new password at next login.
 */
export async function adminResetPassword(input: {
  userId: string;
  reason: string;
  force?: boolean;
}): Promise<AdminActionResult> {
  try {
    const actor = await requireAdmin();
    const userId = uuidSchema.parse(input.userId);
    const reason = reasonSchema.parse(input.reason);
    const admin = createAdminClient();

    const { data: user, error } = await admin.from("users").select("email").eq("id", userId).single();
    if (error) throw error;

    if (input.force) {
      const { error: updateError } = await admin.from("users").update({ force_password_reset: true }).eq("id", userId);
      if (updateError) throw updateError;
    }
    const sent = await sendPasswordResetEmail(user.email);

    await admin.rpc("log_admin_action", {
      p_actor_id: actor.id,
      p_entity: "user",
      p_entity_id: userId,
      p_action: "admin_password_reset",
      p_metadata: { reason, forced: Boolean(input.force), email_sent: sent },
    });
    return sent ? { ok: true } : { ok: false, error: "The reset email could not be sent. Check Resend and email_logs." };
  } catch (err) {
    return fail(err);
  }
}

/** Changes a user's sign-in email (e.g. lost access), with a reason, audit entry and notice to both addresses. */
export async function adminChangeEmail(input: {
  userId: string;
  newEmail: string;
  reason: string;
}): Promise<AdminActionResult> {
  try {
    const actor = await requireAdmin();
    const userId = uuidSchema.parse(input.userId);
    const reason = reasonSchema.parse(input.reason);
    const newEmail = z.email("Please enter a valid email").parse(input.newEmail.trim().toLowerCase());
    const admin = createAdminClient();

    const { data: user, error } = await admin.from("users").select("email, full_name").eq("id", userId).single();
    if (error) throw error;
    if (user.email === newEmail) throw new AdminError("That is already the user's email.");

    const { data: clash } = await admin.from("users").select("id").eq("email", newEmail).maybeSingle();
    if (clash) throw new AdminError("Another account already uses that email.");

    // Updating auth.users syncs public.users.email through a database trigger.
    const { error: authError } = await admin.auth.admin.updateUserById(userId, { email: newEmail, email_confirm: true });
    if (authError) throw authError;

    await admin.rpc("log_admin_action", {
      p_actor_id: actor.id,
      p_entity: "user",
      p_entity_id: userId,
      p_action: "admin_email_changed",
      p_metadata: { from: user.email, to: newEmail, reason },
    });

    const data = { name: user.full_name, oldEmail: user.email, newEmail, reason };
    await Promise.all([
      sendEmail({ template: "admin_email_changed", to: user.email, userId, data }),
      sendEmail({ template: "admin_email_changed", to: newEmail, userId, data }),
    ]);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

/** Whether a member has a linked authenticator app (for the admin user page). */
export async function hasTwoStep(userId: string): Promise<boolean> {
  const { data } = await createAdminClient().auth.admin.mfa.listFactors({ userId });
  return (data?.factors ?? []).some((f) => f.status === "verified");
}

/**
 * Removes an admin's authenticator app (e.g. lost phone). They set up a new
 * one at their next login. Audited, and the admin is emailed.
 */
export async function resetTwoStep(input: { userId: string; reason: string }): Promise<AdminActionResult> {
  try {
    const actor = await requireAdmin();
    const userId = uuidSchema.parse(input.userId);
    const reason = reasonSchema.parse(input.reason);
    if (userId === actor.id) throw new AdminError("Another admin must reset your own two-step login.");
    const admin = createAdminClient();

    const { data, error } = await admin.auth.admin.mfa.listFactors({ userId });
    if (error) throw error;
    const factors = data?.factors ?? [];
    if (factors.length === 0) throw new AdminError("This account has no two-step login to reset.");
    for (const f of factors) {
      const { error: delError } = await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId });
      if (delError) throw delError;
    }

    const { data: user } = await admin.from("users").select("email, full_name, preferred_language").eq("id", userId).single();
    await admin.rpc("log_admin_action", {
      p_actor_id: actor.id,
      p_entity: "user",
      p_entity_id: userId,
      p_action: "two_step_reset",
      p_metadata: { reason, factors_removed: factors.length },
    });
    if (user) {
      await sendEmail({
        template: "two_step_reset",
        to: user.email,
        userId,
        data: { name: user.full_name, reason, loginUrl: `${publicEnv.appUrl()}/login?next=/admin` },
      });
    }
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

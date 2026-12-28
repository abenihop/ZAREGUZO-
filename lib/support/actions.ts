"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveUserWithRole, getCurrentUser } from "@/lib/auth/session";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";
import { SITE } from "@/lib/site";
import type { SupportStatus, SupportTicketRow } from "@/types/database";
import { SUPPORT_TOPICS, TOPIC_LABEL, bookingRef } from "@/lib/support/topics";

/**
 * Support requests. Members open and reply to their own requests; admins
 * answer them. The database functions check who may do what; these actions
 * validate input and send the emails.
 */
export type SupportResult = { ok: true; id?: string } | { ok: false; error: string };

const body = z.string().trim().min(2, "too_short").max(4000, "too_long");

function fail(e: unknown): SupportResult {
  if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "invalid" };
  const msg = e && typeof e === "object" && "message" in e ? String(e.message) : "";
  if (/a lot of requests|too many open/i.test(msg)) return { ok: false, error: "limit" };
  if (/too many messages/i.test(msg)) return { ok: false, error: "message_limit" };
  if (/closed/i.test(msg)) return { ok: false, error: "closed" };
  if (/not yours/i.test(msg)) return { ok: false, error: "not_your_booking" };
  return { ok: false, error: "generic" };
}

async function member() {
  const user = await getCurrentUser();
  return user?.profile && user.profile.account_status === "active" ? { ...user, profile: user.profile } : null;
}

/** Emails the team about a new request or a member's reply. */
async function alertTeam(t: SupportTicketRow, kind: string, message: string) {
  const admin = createAdminClient();
  const { data: u } = await admin.from("users").select("full_name, email").eq("id", t.user_id).single();
  await sendEmail({
    template: "support_team_alert",
    to: SITE.email,
    locale: "en",
    data: {
      kind,
      reference: t.reference,
      topic: TOPIC_LABEL[t.topic],
      member: u?.full_name ?? "Member",
      email: u?.email ?? "",
      subject: t.subject,
      booking: bookingRef(t.match_id),
      message,
      adminUrl: `${publicEnv.appUrl()}/admin/support/${t.id}`,
    },
  });
}

const createSchema = z.object({
  topic: z.enum(SUPPORT_TOPICS),
  subject: z.string().trim().min(3, "subject_short").max(120),
  message: body,
  matchId: z.guid().optional().or(z.literal("")).transform((v) => v || null),
});

export async function createTicket(input: z.input<typeof createSchema>): Promise<SupportResult> {
  try {
    const user = await member();
    if (!user) return { ok: false, error: "login" };
    const d = createSchema.parse(input);
    const supabase = await createClient();
    const { data: t, error } = await supabase.rpc("support_ticket_create", {
      p_topic: d.topic,
      p_subject: d.subject,
      p_body: d.message,
      p_match_id: d.matchId,
    });
    if (error) throw error;
    after(async () => {
      await Promise.all([
        alertTeam(t, "New support request", d.message),
        sendEmail({
          template: "support_ticket_received",
          to: user.profile.email,
          userId: user.id,
          data: { name: user.profile.full_name.split(" ")[0], reference: t.reference, subject: t.subject, ticketUrl: `${publicEnv.appUrl()}/dashboard/support/${t.id}` },
        }),
      ]).catch((e) => console.error("[support] email failed", e));
    });
    revalidatePath("/dashboard/support");
    return { ok: true, id: t.id };
  } catch (e) {
    return fail(e);
  }
}

export async function replyTicket(input: { ticketId: string; message: string }): Promise<SupportResult> {
  try {
    const user = await member();
    if (!user) return { ok: false, error: "login" };
    const ticketId = z.guid().parse(input.ticketId);
    const message = body.parse(input.message);
    const supabase = await createClient();
    const { data: t, error } = await supabase.rpc("support_reply", { p_ticket: ticketId, p_body: message });
    if (error) throw error;
    after(() => alertTeam(t, "New reply on a support request", message).catch((e) => console.error("[support] email failed", e)));
    revalidatePath(`/dashboard/support/${ticketId}`);
    revalidatePath("/dashboard/support");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function closeTicket(ticketId: string): Promise<SupportResult> {
  try {
    if (!(await member())) return { ok: false, error: "login" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("support_set_status", { p_ticket: z.guid().parse(ticketId), p_status: "closed" });
    if (error) throw error;
    revalidatePath(`/dashboard/support/${ticketId}`);
    revalidatePath("/dashboard/support");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

// ── Admin ────────────────────────────────────────────────────────────

export async function adminReply(input: { ticketId: string; message: string; close?: boolean }): Promise<SupportResult> {
  try {
    if (!(await getActiveUserWithRole("admin"))) return { ok: false, error: "Only administrators can do this." };
    const ticketId = z.guid().parse(input.ticketId);
    const message = body.parse(input.message);
    const supabase = await createClient(); // the admin's own session, so the reply names them
    const { data: t, error } = await supabase.rpc("support_reply", { p_ticket: ticketId, p_body: message });
    if (error) throw error;
    if (input.close) {
      const { error: e2 } = await supabase.rpc("support_set_status", { p_ticket: ticketId, p_status: "closed" });
      if (e2) throw e2;
    }
    const { data: u } = await createAdminClient().from("users").select("full_name, email").eq("id", t.user_id).single();
    if (u) {
      await sendEmail({
        template: "support_reply",
        to: u.email,
        userId: t.user_id,
        data: { name: u.full_name.split(" ")[0], reference: t.reference, subject: t.subject, reply: message, ticketUrl: `${publicEnv.appUrl()}/dashboard/support/${t.id}` },
      });
    }
    revalidatePath(`/admin/support/${ticketId}`);
    revalidatePath("/admin/support");
    return { ok: true };
  } catch (e) {
    const r = fail(e);
    return r.ok ? r : { ok: false, error: r.error === "too_short" ? "Write a reply first." : "Couldn't send the reply. Please try again." };
  }
}

export async function adminSetStatus(ticketId: string, status: SupportStatus): Promise<SupportResult> {
  try {
    if (!(await getActiveUserWithRole("admin"))) return { ok: false, error: "Only administrators can do this." };
    const supabase = await createClient();
    const { error } = await supabase.rpc("support_set_status", { p_ticket: z.guid().parse(ticketId), p_status: status });
    if (error) throw error;
    revalidatePath(`/admin/support/${ticketId}`);
    revalidatePath("/admin/support");
    return { ok: true };
  } catch {
    return { ok: false, error: "Couldn't update the status." };
  }
}

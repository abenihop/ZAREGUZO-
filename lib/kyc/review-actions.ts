"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getActiveUserWithRole } from "@/lib/auth/session";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";
import type { KycCheck } from "@/types/database";

export type ReviewResult = { ok: true } | { ok: false; error: string };

async function reviewer() {
  const r = await getActiveUserWithRole(["admin", "hub_staff"]);
  if (!r) throw new Error("Only reviewers can do this.");
  return r;
}

function fail(e: unknown): ReviewResult {
  if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Invalid input" };
  if (e && typeof e === "object" && "message" in e) return { ok: false, error: String(e.message) };
  return { ok: false, error: "Something went wrong" };
}

function refresh() {
  revalidatePath("/admin/kyc");
  revalidatePath("/hub/kyc");
  revalidatePath("/admin");
}

const CHECKS = ["name_match_confirmed", "expiry_checked", "face_match_confirmed"] as const;

/** Ticks or unticks one reviewer check. Each change is written to the audit log by the database. */
export async function setKycCheck(input: { documentId: string; check: KycCheck; value: boolean }): Promise<ReviewResult> {
  try {
    await reviewer();
    const supabase = await createClient();
    const { error } = await supabase.rpc("kyc_set_check", {
      p_document_id: z.guid().parse(input.documentId),
      p_check: z.enum(CHECKS).parse(input.check),
      p_value: input.value === true,
    });
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function setKycNotes(input: { documentId: string; notes: string }): Promise<ReviewResult> {
  try {
    await reviewer();
    const supabase = await createClient();
    const { error } = await supabase.rpc("kyc_set_review_notes", {
      p_document_id: z.guid().parse(input.documentId),
      p_notes: z.string().max(1000, "Notes: 1,000 characters maximum").parse(input.notes),
    });
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Approve (needs all checks, enforced by the database) or reject with a reason the user sees. */
export async function reviewKyc(input: { userId: string; decision: "approved" | "rejected"; reason?: string }): Promise<ReviewResult> {
  try {
    await reviewer();
    const userId = z.guid().parse(input.userId);
    const why =
      input.decision === "rejected"
        ? z.string().trim().min(5, "Please give a reason (at least 5 characters)").max(1000).parse(input.reason)
        : null;
    const supabase = await createClient();
    const { data: user, error } = await supabase.rpc("admin_review_kyc", { p_user_id: userId, p_decision: input.decision, p_reason: why });
    if (error) throw error;

    const app = publicEnv.appUrl();
    const name = user.full_name || user.email;
    if (input.decision === "approved") {
      await sendEmail({ template: "kyc_approved", to: user.email, userId, data: { name, dashboardUrl: `${app}/dashboard` } });
    } else {
      await sendEmail({ template: "kyc_rejected", to: user.email, userId, data: { name, reason: why!, kycUrl: `${app}/dashboard/kyc` } });
    }
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

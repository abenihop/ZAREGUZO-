"use server";
import { isMember } from "@/lib/auth/member";

import { REVIEW_TAGS } from "@/lib/reviews";
import { trackEvent } from "@/lib/analytics/track";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { markChatNotificationsRead } from "@/lib/notifications/read";
import { getCurrentUser, isAdminSession } from "@/lib/auth/session";
import { getPaymentProvider, ManualPaymentProvider, type PaymentMethod } from "@/lib/payments";
import { notifyBooking, notifyPaymentReported, notifyRequest, sendPaymentInstructions, type PayToAccount } from "./notify";
import { PAYMENT_WINDOW_HOURS } from "./housekeeping";
import { formatMoney } from "@/lib/format";
import type { MessageRow } from "@/types/database";

/**
 * Actions on a booking (match). Each runs with the user's own Supabase
 * session: the database decides who may do what (see the 0200 migration).
 */
export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

const uuid = z.guid();
const fail = (error: unknown): { ok: false; error: string } => ({
  ok: false,
  error: typeof error === "string" ? error : ((error as { message?: string })?.message ?? "generic"),
});

async function activeUser() {
  const user = await getCurrentUser();
  return user?.profile && user.profile.account_status === "active" ? { ...user, profile: user.profile } : null;
}

function refresh(matchId: string) {
  revalidatePath(`/dashboard/matches/${matchId}`);
  revalidatePath("/dashboard");
}

// ── Traveller offers to carry a parcel (the other way to match) ──────
export async function offerToCarry(input: { tripId: string; itemId: string }): Promise<ActionResult<string>> {
  if (!uuid.safeParse(input.tripId).success || !uuid.safeParse(input.itemId).success) return fail("invalid");
  const user = await activeUser();
  if (!isMember(user?.profile)) return fail("wrong_role");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_match", { p_trip_id: input.tripId, p_item_id: input.itemId });
  if (error || !data) return fail(error);
  await notifyBooking(data, "created");
  await trackEvent("booking_created");
  revalidatePath("/dashboard");
  return { ok: true, data };
}

// ── Either person can cancel before payment (a sender withdraws a request) ──
export async function cancelBooking(matchId: string): Promise<ActionResult> {
  if (!uuid.safeParse(matchId).success) return fail("invalid");
  if (!(await activeUser())) return fail("signed_out");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("matches")
    .update({ status: "cancelled" })
    .eq("id", matchId)
    .in("status", ["pending_traveller_approval", "pending_payment"])
    .select("id")
    .maybeSingle();
  if (error) return fail(error);
  if (!data) return fail("not_found");
  refresh(matchId);
  revalidatePath("/live-journeys");
  return { ok: true };
}

// ── Traveller answers a booking request ─────────────────────────────
const respondSchema = z.discriminatedUnion("accept", [
  z.object({
    accept: z.literal(true),
    weightKg: z.number().min(0.1).max(100).optional(),
    price: z.number().gt(0).max(1_000_000).optional(),
  }),
  z.object({ accept: z.literal(false), reason: z.string().trim().max(300).optional() }),
]);

export async function respondToRequest(matchId: string, input: z.input<typeof respondSchema>): Promise<ActionResult> {
  if (!uuid.safeParse(matchId).success) return fail("invalid");
  const parsed = respondSchema.safeParse(input);
  if (!parsed.success) return fail("invalid");
  if (!(await activeUser())) return fail("signed_out");
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_booking_request", {
    p_match_id: matchId,
    p_accept: v.accept,
    p_weight_kg: v.accept ? (v.weightKg ?? null) : null,
    p_price: v.accept ? (v.price ?? null) : null,
    p_reason: v.accept ? null : v.reason || null,
  });
  if (error) return fail(error);
  await notifyRequest(matchId, v.accept ? "accepted" : "declined", PAYMENT_WINDOW_HOURS);
  refresh(matchId);
  revalidatePath("/live-journeys");
  return { ok: true };
}

// ── Sender chooses how to pay (manual provider shows instructions) ───
const ENABLED_METHODS: PaymentMethod[] = ["bank_transfer", "telebirr", "cash"];

export async function choosePaymentMethod(input: { matchId: string; method: PaymentMethod }): Promise<
  ActionResult<{ reference: string; instructions: string[]; accounts: PayToAccount[]; emailed: boolean }>
> {
  if (!uuid.safeParse(input.matchId).success || !ENABLED_METHODS.includes(input.method)) return fail("invalid");
  const user = await activeUser();
  if (!user) return fail("signed_out");
  const supabase = await createClient();
  const { data: payment, error } = await supabase
    .from("payments")
    .update({ method: input.method })
    .eq("match_id", input.matchId)
    .eq("payer_id", user.id)
    .eq("status", "pending")
    .select("*")
    .maybeSingle();
  if (error || !payment) return fail(error ?? "generic");

  // TODO(payments): a gateway provider returns { kind: "redirect", checkoutUrl } here instead.
  const result = await getPaymentProvider(input.method, supabase).initiate({
    paymentId: payment.id,
    matchId: input.matchId,
    amount: payment.amount,
    currency: payment.currency,
    method: input.method,
    payer: { id: user.id, email: user.profile.email, fullName: user.profile.full_name, phone: user.profile.phone },
    returnUrl: `/dashboard/matches/${input.matchId}`,
  });
  if (result.kind !== "manual_instructions") return fail("generic");

  // Where to pay: active details for this method in the booking's currency (or any currency).
  const method = input.method as "bank_transfer" | "telebirr" | "cash";
  const { data: rows } = await supabase
    .from("payment_accounts")
    .select("label, details, notes, currency, sort_order")
    .eq("method", method)
    .eq("active", true)
    .order("sort_order")
    .order("label");
  const exact = (rows ?? []).filter((r) => r.currency === payment.currency);
  const matching: PayToAccount[] = (exact.length ? exact : (rows ?? []).filter((r) => r.currency === null)).map((r) => ({
    label: r.label,
    details: r.details,
    notes: r.notes,
  }));
  const accounts = matching;
  // Only methods with details set up can be chosen, so the sender always gets them straight away.
  if (accounts.length === 0) return fail("method_unavailable");
  await sendPaymentInstructions({
    matchId: input.matchId,
    method,
    reference: result.reference,
    amount: formatMoney(payment.amount, payment.currency),
    accounts,
  });
  refresh(input.matchId);
  return { ok: true, data: { reference: result.reference, instructions: result.instructions, accounts, emailed: true } };
}

// ── Sender: "I've paid" — tells admins which payment to look for ──
export async function reportPaymentSent(input: { matchId: string; note?: string }): Promise<ActionResult> {
  if (!uuid.safeParse(input.matchId).success) return fail("invalid");
  const note = (input.note ?? "").trim().slice(0, 200);
  if (!(await activeUser())) return fail("signed_out");
  const supabase = await createClient();
  const { data: before } = await supabase.from("payments").select("sender_reported_paid_at").eq("match_id", input.matchId).maybeSingle();
  const { error } = await supabase.rpc("report_payment_sent", { p_match_id: input.matchId, p_note: note || null });
  if (error) return fail(error);
  if (!before?.sender_reported_paid_at) {
    const { data: p } = await supabase.from("payments").select("amount, currency, method").eq("match_id", input.matchId).maybeSingle();
    if (p)
      await notifyPaymentReported({
        matchId: input.matchId,
        method: p.method,
        amount: formatMoney(p.amount, p.currency),
        reference: ManualPaymentProvider.referenceFor(input.matchId),
        note: note || null,
      });
  }
  refresh(input.matchId);
  revalidatePath("/admin/matches");
  return { ok: true };
}

// ── Admin / test: confirm a manual payment arrived → held in escrow ──
const markPaidSchema = z.object({
  paymentId: uuid,
  method: z.enum(["telebirr", "chapa", "paypal", "card", "bank_transfer", "cash"]),
  reference: z.string().trim().max(120).optional(),
});

export async function adminMarkPaid(input: z.input<typeof markPaidSchema>): Promise<ActionResult> {
  const parsed = markPaidSchema.safeParse(input);
  if (!parsed.success) return fail("invalid");
  const user = await activeUser();
  if (!user || !isAdminSession(user)) return fail("wrong_role");
  const supabase = await createClient(); // the admin's own session, so the audit log names them
  try {
    const row = await new ManualPaymentProvider(supabase).confirmHeldInEscrow({
      paymentId: parsed.data.paymentId,
      method: parsed.data.method,
      externalReference: parsed.data.reference || null,
    });
    await notifyBooking(row.match_id, "paid");
    refresh(row.match_id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

// ── Contact details: both must agree, after payment is in escrow ─────
export async function shareContactDetails(matchId: string): Promise<ActionResult> {
  if (!uuid.safeParse(matchId).success) return fail("invalid");
  const user = await activeUser();
  if (!user) return fail("signed_out");
  const supabase = await createClient();
  const { data: m } = await supabase.from("matches").select("sender_id, traveler_id").eq("id", matchId).maybeSingle();
  if (!m) return fail("invalid");
  const column =
    m.sender_id === user.id ? ("sender_contact_consent_at" as const) : m.traveler_id === user.id ? ("traveler_contact_consent_at" as const) : null;
  if (!column) return fail("wrong_role");
  const { error } = await supabase.from("matches").update(column === "sender_contact_consent_at" ? { sender_contact_consent_at: new Date().toISOString() } : { traveler_contact_consent_at: new Date().toISOString() }).eq("id", matchId).is(column, null);
  if (error) return fail(error);
  refresh(matchId);
  return { ok: true };
}

// ── Handovers by code (traveller). Hub handovers come in Step 5. ─────
export async function confirmHandoverWithCode(input: {
  matchId: string;
  type: "drop_off" | "collection";
  code: string;
  hubId?: string;
  signature?: string;
  photoPath?: string;
  notes?: string;
}): Promise<ActionResult> {
  const parsed = z
    .object({
      matchId: uuid,
      type: z.enum(["drop_off", "collection"]),
      code: z.string().trim().regex(/^\d{6}$/, "invalid_code"),
      hubId: uuid.optional(),
      signature: z.string().startsWith("data:image/png;base64,").max(300_000).optional(),
      photoPath: z.string().max(300).optional(),
      notes: z.string().trim().max(1000).optional(),
    })
    .safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues.some((i) => i.path[0] === "code") ? "invalid_code" : "invalid");
  const d = parsed.data;
  if (d.photoPath && (!d.photoPath.startsWith(`${d.matchId}/`) || d.photoPath.includes(".."))) return fail("invalid");
  if (!(await activeUser())) return fail("signed_out");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("confirm_handover", {
    p_match_id: d.matchId,
    p_type: d.type,
    p_code: d.code,
    p_hub_id: d.hubId ?? null,
    p_signature_data: d.signature ?? null,
    p_photo_url: d.photoPath ?? null,
    p_notes: d.notes || null,
  });
  if (error) return fail(error);
  const result = data as { ok: boolean; error?: string };
  if (!result.ok) return fail(result.error ?? "invalid_code");
  if (d.type === "collection") await notifyBooking(d.matchId, "delivered");
  refresh(d.matchId);
  revalidatePath("/hub");
  return { ok: true };
}

export async function markInTransit(matchId: string): Promise<ActionResult> {
  if (!uuid.safeParse(matchId).success) return fail("invalid");
  if (!(await activeUser())) return fail("signed_out");
  const supabase = await createClient();
  const { error } = await supabase.from("matches").update({ status: "in_transit" }).eq("id", matchId).eq("status", "handed_to_traveler");
  if (error) return fail(error);
  refresh(matchId);
  return { ok: true };
}

// ── Chat ────────────────────────────────────────────────────────────
export async function sendMessage(input: { matchId: string; body: string }): Promise<ActionResult<MessageRow>> {
  const parsed = z.object({ matchId: uuid, body: z.string().trim().min(1).max(2000) }).safeParse(input);
  if (!parsed.success) return fail("invalid");
  const user = await activeUser();
  if (!user) return fail("signed_out");
  const supabase = await createClient();
  // The database masks phone numbers and emails until contact details are revealed.
  const { data, error } = await supabase
    .from("messages")
    .insert({ match_id: parsed.data.matchId, sender_id: user.id, body: parsed.data.body })
    .select("*")
    .single();
  if (error || !data) return fail(error);
  return { ok: true, data: data as MessageRow };
}

export async function fetchMessages(matchId: string): Promise<ActionResult<MessageRow[]>> {
  if (!uuid.safeParse(matchId).success) return fail("invalid");
  const user = await activeUser();
  if (!user) return fail("signed_out");
  const supabase = await createClient();
  const { data, error } = await supabase.from("messages").select("*").eq("match_id", matchId).order("sent_at").limit(500);
  if (error) return fail(error);
  // Mark what the other person sent as read.
  if (data?.some((m) => m.sender_id && m.sender_id !== user.id && !m.read_at)) {
    await supabase.from("messages").update({ read_at: new Date().toISOString() }).eq("match_id", matchId).neq("sender_id", user.id).is("read_at", null);
    await markChatNotificationsRead(supabase, user.id, matchId);
  }
  return { ok: true, data: (data ?? []) as MessageRow[] };
}

// ── Disputes and reviews ────────────────────────────────────────────
export async function openDispute(input: { matchId: string; reason: string; evidence?: string[] }): Promise<ActionResult> {
  const parsed = z
    .object({ matchId: uuid, reason: z.string().trim().min(10).max(2000), evidence: z.array(z.string().max(300)).max(5).default([]) })
    .safeParse(input);
  if (!parsed.success) return fail("dispute_reason");
  const user = await activeUser();
  if (!user) return fail("signed_out");
  // Evidence must sit in this user's own folder for this booking.
  const prefix = `${parsed.data.matchId}/${user.id}/`;
  if (parsed.data.evidence.some((p) => !p.startsWith(prefix) || p.includes(".."))) return fail("invalid");
  const supabase = await createClient();
  const { error } = await supabase.rpc("open_dispute", {
    p_match_id: parsed.data.matchId,
    p_reason: parsed.data.reason,
    p_evidence_urls: parsed.data.evidence,
  });
  if (error) return fail(error);
  await notifyBooking(parsed.data.matchId, "dispute_opened");
  refresh(parsed.data.matchId);
  return { ok: true };
}

export async function leaveReview(input: { matchId: string; rating: number; comment?: string; tags?: string[] }): Promise<ActionResult> {
  const parsed = z
    .object({
      matchId: uuid,
      rating: z.coerce.number().int().min(1).max(5),
      comment: z.string().trim().max(1000).optional(),
      tags: z.array(z.enum(REVIEW_TAGS)).max(6).optional(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("invalid");
  const user = await activeUser();
  if (!user) return fail("signed_out");
  const supabase = await createClient();
  // reviewer/reviewee are set by the database from the booking.
  const { error } = await supabase.from("reviews").insert({
    match_id: parsed.data.matchId,
    reviewer_id: user.id,
    reviewee_id: user.id,
    rating: parsed.data.rating,
    comment: parsed.data.comment || null,
    tags: [...new Set(parsed.data.tags ?? [])],
  });
  if (error) return fail(error.code === "23505" ? "already_reviewed" : error);
  refresh(parsed.data.matchId);
  return { ok: true };
}


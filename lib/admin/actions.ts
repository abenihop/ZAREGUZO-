"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveUserWithRole } from "@/lib/auth/session";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";
import { notifyReleasedPayments } from "@/lib/payments/auto-release";
import { ManualPaymentProvider } from "@/lib/payments/manual-provider";
import { createTranslator } from "@/lib/i18n/translate";
import { getMessages } from "@/lib/i18n/dictionaries";
import { formatDate, formatMoney } from "@/lib/format";
import { CURRENCY_CODES, type DisputeStatus, type HubStatus, type HubType, type UserRole } from "@/types/database";

/**
 * Admin-only operations. Each one re-checks the admin role, runs with the
 * admin's own Supabase session (so database rules apply and the audit log
 * names them) and only uses the service role to read email addresses.
 */
export type AdminResult = { ok: true } | { ok: false; error: string };

const uuid = z.guid();
const reason = z.string().trim().min(5, "Please give a reason (at least 5 characters)").max(1000);

async function admin() {
  const a = await getActiveUserWithRole("admin");
  if (!a) throw new Error("Only administrators can do this.");
  return a;
}

function fail(e: unknown): AdminResult {
  if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Invalid input" };
  if (e && typeof e === "object" && "message" in e) return { ok: false, error: String(e.message) };
  return { ok: false, error: "Something went wrong" };
}

// ── Escrow ──────────────────────────────────────────────────────────
export async function releasePayment(paymentId: string): Promise<AdminResult> {
  try {
    await admin();
    const row = await new ManualPaymentProvider(await createClient()).release({ paymentId: uuid.parse(paymentId) });
    await notifyReleasedPayments({ notifyAdmins: false }).catch(() => undefined); // email the traveller
    revalidatePath(`/dashboard/matches/${row.match_id}`);
    revalidatePath("/admin/matches");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

// ── Payouts ─────────────────────────────────────────────────────────
const payoutSchema = z.object({
  paymentId: uuid,
  paidOn: z.iso.date("Choose the date you paid"),
  method: z.enum(["bank_transfer", "telebirr", "other"]),
  reference: z.string().trim().min(2, "Enter the transfer reference").max(120),
  amount: z.coerce.number().positive("Enter the amount paid").max(1_000_000),
  note: z.string().trim().max(500).optional(),
});

/** Records (or corrects) how and when the traveller was paid, and emails them the first time. */
export async function recordPayout(input: z.input<typeof payoutSchema>): Promise<AdminResult> {
  try {
    await admin();
    const d = payoutSchema.parse(input);
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("record_payout", {
      p_payment_id: d.paymentId,
      p_paid_on: d.paidOn,
      p_method: d.method,
      p_reference: d.reference,
      p_amount: d.amount,
      p_note: d.note || null,
    });
    if (error) return fail(error);
    const r = data as { id: string; corrected: boolean };
    const sa = createAdminClient();
    const { data: po } = await sa.from("payouts").select("*").eq("id", r.id).single();
    if (po && !po.notified_at) {
      const [{ data: tr }, { data: m }] = await Promise.all([
        sa.from("users").select("id, email, full_name, preferred_language").eq("id", po.traveller_id).single(),
        sa.from("matches").select("trip_id").eq("id", po.match_id).single(),
      ]);
      const { data: trip } = m ? await sa.from("trips").select("departure_city, destination_city").eq("id", m.trip_id).single() : { data: null };
      if (tr) {
        const locale = tr.preferred_language === "am" ? "am" : "en";
        const t = createTranslator(getMessages(locale));
        const sent = await sendEmail({
          template: "payout_sent",
          to: tr.email,
          userId: tr.id,
          locale,
          data: {
            name: tr.full_name.split(" ")[0] || tr.full_name,
            amount: formatMoney(Number(po.amount), po.currency, locale),
            route: trip ? `${trip.departure_city} → ${trip.destination_city}` : "",
            reference: ManualPaymentProvider.referenceFor(po.match_id),
            paidOn: formatDate(po.paid_on, locale),
            method: t(`payout.sent.methods.${po.method}`),
            transferRef: po.reference,
            matchUrl: `${publicEnv.appUrl()}/dashboard/matches/${po.match_id}`,
          },
        });
        if (sent.ok) await sa.from("payouts").update({ notified_at: new Date().toISOString() }).eq("id", po.id);
      }
    }
    if (po) revalidatePath(`/dashboard/matches/${po.match_id}`);
    revalidatePath("/admin/payouts");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function refundPayment(input: { paymentId: string; reason: string }): Promise<AdminResult> {
  try {
    await admin();
    const row = await new ManualPaymentProvider(await createClient()).refund({ paymentId: uuid.parse(input.paymentId), reason: reason.parse(input.reason) });
    revalidatePath(`/dashboard/matches/${row.match_id}`);
    revalidatePath("/admin/matches");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

// ── Disputes ────────────────────────────────────────────────────────
const OUTCOME_LABEL: Record<string, Record<string, string>> = {
  en: {
    resolved_traveler: "Resolved in favour of the traveller",
    resolved_sender: "Resolved in favour of the sender — the payment is refunded",
    resolved_split: "Resolved with a split between sender and traveller",
    closed: "Closed — the delivery continues as normal",
  },
  am: {
    resolved_traveler: "ለተጓዡ በሚጠቅም ሁኔታ ተፈቷል",
    resolved_sender: "ለላኪው በሚጠቅም ሁኔታ ተፈቷል — ክፍያው ተመላሽ ይደረጋል",
    resolved_split: "በላኪው እና በተጓዡ መካከል በመከፋፈል ተፈቷል",
    closed: "ተዘግቷል — መላኩ እንደተለመደው ይቀጥላል",
  },
};

export async function resolveDispute(input: { disputeId: string; outcome: DisputeStatus; notes: string }): Promise<AdminResult> {
  try {
    await admin();
    const disputeId = uuid.parse(input.disputeId);
    const notes = input.outcome === "under_review" ? input.notes.trim() : reason.parse(input.notes);
    const supabase = await createClient();
    const { data: d, error } = await supabase.rpc("resolve_dispute", { p_dispute_id: disputeId, p_outcome: input.outcome, p_notes: notes });
    if (error) throw error;

    if (input.outcome !== "under_review") {
      const svc = createAdminClient();
      const { data: m } = await svc.from("matches").select("id, sender_id, traveler_id, trip_id").eq("id", d.match_id).single();
      if (m) {
        const [{ data: trip }, { data: people }] = await Promise.all([
          svc.from("trips").select("departure_city, destination_city").eq("id", m.trip_id).maybeSingle(),
          svc.from("users").select("id, email, full_name, preferred_language").in("id", [m.sender_id, m.traveler_id]),
        ]);
        const route = trip ? `${trip.departure_city} → ${trip.destination_city}` : "";
        await Promise.all(
          (people ?? []).map((p) => {
            const lang = p.preferred_language === "am" ? "am" : "en";
            return sendEmail({
              template: "dispute_resolved",
              to: p.email,
              userId: p.id,
              data: {
                name: p.full_name || p.email,
                route,
                outcome: OUTCOME_LABEL[lang][input.outcome] ?? input.outcome,
                notes,
                matchUrl: `${publicEnv.appUrl()}/dashboard/matches/${m.id}`,
              },
            });
          }),
        );
      }
    }
    revalidatePath(`/admin/disputes/${disputeId}`);
    revalidatePath("/admin/disputes");
    revalidatePath(`/dashboard/matches/${d.match_id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

// ── Hubs ────────────────────────────────────────────────────────────
const hubSchema = z.object({
  id: z.guid().optional(),
  name: z.string().trim().min(2, "Enter the hub name").max(120),
  type: z.enum(["partner_shop", "owned_hub"]),
  city: z.string().trim().min(2, "Enter the city").max(80),
  country: z.string().trim().min(2, "Enter the country").max(80),
  address: z.string().trim().max(300).optional(),
  contactPhone: z.string().trim().max(40).optional(),
  openingHours: z.string().trim().max(200).optional(),
  status: z.enum(["active", "inactive"]),
  staffEmails: z.string().max(4000).optional(),
});

export async function saveHub(input: z.input<typeof hubSchema>): Promise<AdminResult> {
  try {
    await admin();
    const h = hubSchema.parse(input);
    const supabase = await createClient();

    // Staff are given by email and must already have the hub_staff role.
    const emails = [...new Set((h.staffEmails ?? "").split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))];
    let staffIds: string[] = [];
    if (emails.length) {
      const { data: staff, error } = await supabase.from("users").select("id, email, role").in("email", emails);
      if (error) throw error;
      const missing = emails.filter((e) => !staff?.some((s) => s.email.toLowerCase() === e));
      if (missing.length) return { ok: false, error: `No account found for: ${missing.join(", ")}` };
      const wrong = staff!.filter((s) => s.role !== "hub_staff");
      if (wrong.length) return { ok: false, error: `Give these accounts the Hub staff role first: ${wrong.map((s) => s.email).join(", ")}` };
      staffIds = staff!.map((s) => s.id);
    }

    const row = {
      name: h.name,
      type: h.type as HubType,
      city: h.city,
      country: h.country,
      address: h.address || null,
      contact_phone: h.contactPhone || null,
      opening_hours: h.openingHours || null,
      status: h.status as HubStatus,
      staff_user_ids: staffIds,
    };
    const { error } = h.id ? await supabase.from("hubs").update(row).eq("id", h.id) : await supabase.from("hubs").insert(row);
    if (error) throw error;
    revalidatePath("/admin/hubs");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

// ── Roles ───────────────────────────────────────────────────────────
export async function setUserRole(input: { userId: string; role: UserRole; reason: string }): Promise<AdminResult> {
  try {
    const actor = await admin();
    const userId = uuid.parse(input.userId);
    const role = z.enum(["traveler", "sender", "hub_staff", "admin"]).parse(input.role);
    const why = reason.parse(input.reason);
    if (userId === actor.id) return { ok: false, error: "You cannot change your own role." };
    const supabase = await createClient();
    const { error } = await supabase.from("users").update({ role }).eq("id", userId);
    if (error) throw error;
    await createAdminClient().rpc("log_admin_action", {
      p_actor_id: actor.id,
      p_entity: "user",
      p_entity_id: userId,
      p_action: "role_changed",
      p_metadata: { role, reason: why },
    });
    revalidatePath(`/admin/users/${userId}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}


// ── Payment details shown to senders (manual payments) ─────────────
const paymentAccountSchema = z.object({
  id: z.guid().optional(),
  method: z.enum(["bank_transfer", "telebirr", "cash"]),
  currency: z.enum(CURRENCY_CODES).or(z.literal("")).optional(),
  label: z.string().trim().min(2, "Enter a short name, e.g. 'UK bank account (GBP)'").max(80),
  details: z.string().trim().min(3, "Enter the payment details").max(1000),
  notes: z.string().trim().max(500).optional(),
  active: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export async function savePaymentAccount(input: z.input<typeof paymentAccountSchema>): Promise<AdminResult> {
  try {
    await admin();
    const p = paymentAccountSchema.parse(input);
    const supabase = await createClient();
    const row = {
      method: p.method,
      currency: p.currency ? p.currency : null,
      label: p.label,
      details: p.details,
      notes: p.notes || null,
      active: p.active,
      sort_order: p.sortOrder,
    };
    const { error } = p.id
      ? await supabase.from("payment_accounts").update(row).eq("id", p.id)
      : await supabase.from("payment_accounts").insert(row);
    if (error) throw error;
    revalidatePath("/admin/payment-details");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

// ── Reviews ─────────────────────────────────────────────────────────
export async function setReviewHidden(input: { reviewId: string; hidden: boolean; reason?: string; userId: string }): Promise<AdminResult> {
  try {
    await admin();
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_set_review_hidden", {
      p_review: uuid.parse(input.reviewId),
      p_hidden: input.hidden,
      p_reason: input.reason?.trim() || null,
    });
    if (error) throw new Error(error.message);
    revalidatePath(`/admin/users/${uuid.parse(input.userId)}`);
    revalidatePath(`/travellers/${input.userId}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

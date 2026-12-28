"use server";

import { trackEvent } from "@/lib/analytics/track";
import { CURRENCY_CODES } from "@/types/database";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { notifyRouteAlerts } from "@/lib/route-alerts/notify";
import { notifyFollowers } from "@/lib/marketplace/follow-notify";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { todayIso } from "@/lib/format";
import { notifyBooking } from "./notify";

/**
 * Marketplace writes. Every write runs with the signed-in user's own Supabase
 * session, so Row Level Security and the database guards decide what is
 * allowed (own data only, roles, document confirmations, KYC for matching).
 */
export type PostResult = { ok: true; id: string } | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

const date = z.iso.date();
const city = z.string().trim().min(2).max(80);

async function activeUser() {
  const user = await getCurrentUser();
  if (!user?.profile || user.profile.account_status !== "active") return null;
  return user as NonNullable<typeof user> & { profile: NonNullable<typeof user.profile> };
}

// Optional short note; blank is stored as NULL. The database also masks any phone or email in it.
const note = z.string().trim().max(300, "300 characters maximum").optional().or(z.literal(""));

// ── Items (senders) ─────────────────────────────────────────────────
const itemSchema = z.object({
  description: z.string().trim().min(3, "Please describe your item").max(2000),
  weightKg: z.coerce.number().positive("Enter a weight above 0").max(50, "50 kg maximum"),
  departureCity: city.optional().or(z.literal("")),
  destinationCity: city,
  preferredDate: date.refine((d) => d >= todayIso(), "Choose today or a later date").optional().or(z.literal("")),
  declaredValue: z.coerce.number().min(0).max(1_000_000).optional().or(z.literal("")),
  photoUrls: z.array(z.url()).min(1, "Add at least one photo").max(10, "10 photos maximum"),
  prohibitedItemsAck: z.literal(true, "Please confirm your item contains no prohibited items"),
  senderNote: note,
});

export async function createItem(input: z.input<typeof itemSchema>): Promise<PostResult> {
  const user = await activeUser();
  if (!user) return { ok: false, error: "signed_out" };
  if (user.profile.role !== "sender") return { ok: false, error: "wrong_role" };

  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const d = parsed.data;
  if (d.departureCity && d.departureCity.toLowerCase() === d.destinationCity.toLowerCase()) {
    return { ok: false, error: "invalid", fieldErrors: { destinationCity: ["Choose a different destination"] } };
  }

  // Photos must be in this user's own folder of the item-photos bucket.
  const ownPrefix = `/storage/v1/object/public/item-photos/${user.id}/`;
  if (d.photoUrls.some((u) => !new URL(u).pathname.startsWith(ownPrefix))) {
    return { ok: false, error: "invalid", fieldErrors: { photoUrls: ["Invalid photo"] } };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .insert({
      sender_id: user.id,
      description: d.description,
      weight_kg: d.weightKg,
      departure_city: d.departureCity || null,
      destination_city: d.destinationCity,
      preferred_date: d.preferredDate || null,
      declared_value: d.declaredValue === "" || d.declaredValue === undefined ? null : d.declaredValue,
      photo_urls: d.photoUrls,
      prohibited_items_ack: true,
      sender_note: d.senderNote || null,
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: error?.message ?? "generic" };

  await trackEvent("item_posted");
  revalidatePath("/dashboard");
  return { ok: true, id: data.id };
}

// ── Trips (travellers) ──────────────────────────────────────────────
const tripSchema = z.object({
  departureCity: city,
  destinationCity: city,
  flightDate: date.refine((d) => d >= todayIso(), "Flight date cannot be in the past"),
  airline: z.string().trim().max(80).optional().or(z.literal("")),
  availableKg: z.coerce.number().positive("Enter the spare space").max(100, "100 kg maximum"),
  pricePerKg: z.coerce.number().min(0).max(10_000),
  currency: z.enum(CURRENCY_CODES),
  visaStatusConfirmed: z.literal(true, "Please confirm your visa status"),
  routeDocumentValidConfirmed: z.literal(true, "Please confirm your travel document"),
  travellerNote: note,
});

export async function createTrip(input: z.input<typeof tripSchema>): Promise<PostResult> {
  const user = await activeUser();
  if (!user) return { ok: false, error: "signed_out" };
  if (user.profile.role !== "traveler") return { ok: false, error: "wrong_role" };

  const parsed = tripSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const d = parsed.data;
  if (d.departureCity.toLowerCase() === d.destinationCity.toLowerCase()) {
    return { ok: false, error: "invalid", fieldErrors: { destinationCity: ["Choose a different destination"] } };
  }

  const supabase = await createClient();

  // The two document confirmations are separate ticks stored on the profile.
  if (!user.profile.visa_status_confirmed || !user.profile.route_document_valid_confirmed) {
    const { error } = await supabase
      .from("users")
      .update({ visa_status_confirmed: true, route_document_valid_confirmed: true })
      .eq("id", user.id);
    if (error) return { ok: false, error: error.message };
  }

  const { data, error } = await supabase
    .from("trips")
    .insert({
      traveler_id: user.id,
      departure_city: d.departureCity,
      destination_city: d.destinationCity,
      flight_date: d.flightDate,
      airline: d.airline || null,
      available_kg: d.availableKg,
      remaining_kg: d.availableKg,
      price_per_kg: d.pricePerKg,
      traveller_note: d.travellerNote || null,
      currency: d.currency,
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: error?.message ?? "generic" };

  await trackEvent("trip_posted");
  // Email members whose route alerts match, after the response is sent.
  const tripId = data.id;
  after(async () => {
    await notifyRouteAlerts(tripId);
    await notifyFollowers(tripId);
  });
  revalidatePath("/dashboard");
  revalidatePath("/live-journeys");
  return { ok: true, id: data.id };
}

// ── Switch between sender and traveller accounts ────────────────────
export async function switchRole(role: "sender" | "traveler"): Promise<{ ok: boolean; error?: string }> {
  const user = await activeUser();
  if (!user) return { ok: false, error: "signed_out" };
  if (!["sender", "traveler"].includes(user.profile.role) || !["sender", "traveler"].includes(role)) {
    return { ok: false, error: "wrong_role" };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("users").update({ role }).eq("id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

// ── Booking request: sender picks one of their items for a trip ─────
export async function requestBooking(input: { tripId: string; itemId: string }): Promise<PostResult> {
  const ids = z.object({ tripId: z.guid(), itemId: z.guid() }).safeParse(input);
  if (!ids.success) return { ok: false, error: "invalid" };
  const user = await activeUser();
  if (!user) return { ok: false, error: "signed_out" };
  if (user.profile.role !== "sender") return { ok: false, error: "wrong_role" };

  // create_match enforces: KYC approved, documents confirmed, trip open,
  // remaining_kg > 0 and weight <= remaining_kg, own item only.
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_match", { p_trip_id: ids.data.tripId, p_item_id: ids.data.itemId });
  if (error || !data) return { ok: false, error: error?.message ?? "generic" };

  await notifyBooking(data, "created");
  await trackEvent("booking_created");
  revalidatePath("/dashboard");
  revalidatePath("/live-journeys");
  return { ok: true, id: data };
}

// ── Edit and cancel own posts ───────────────────────────────────────
// The database rules decide what can change: items only while open, and a
// trip's route, date, price and note only while nothing is booked.
const itemUpdateSchema = itemSchema;
const tripUpdateSchema = tripSchema.omit({ visaStatusConfirmed: true, routeDocumentValidConfirmed: true });

export async function updateItem(id: string, input: z.input<typeof itemUpdateSchema>): Promise<PostResult> {
  if (!z.guid().safeParse(id).success) return { ok: false, error: "invalid" };
  const user = await activeUser();
  if (!user) return { ok: false, error: "signed_out" };
  const parsed = itemUpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const d = parsed.data;
  if (d.departureCity && d.departureCity.toLowerCase() === d.destinationCity.toLowerCase()) {
    return { ok: false, error: "invalid", fieldErrors: { destinationCity: ["Choose a different destination"] } };
  }
  const ownPrefix = `/storage/v1/object/public/item-photos/${user.id}/`;
  if (d.photoUrls.some((u) => !new URL(u).pathname.startsWith(ownPrefix))) {
    return { ok: false, error: "invalid", fieldErrors: { photoUrls: ["Invalid photo"] } };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .update({
      description: d.description,
      weight_kg: d.weightKg,
      departure_city: d.departureCity || null,
      destination_city: d.destinationCity,
      preferred_date: d.preferredDate || null,
      declared_value: d.declaredValue === "" || d.declaredValue === undefined ? null : d.declaredValue,
      photo_urls: d.photoUrls,
      sender_note: d.senderNote || null,
      prohibited_items_ack: true,
    })
    .eq("id", id)
    .eq("sender_id", user.id)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "generic" };
  revalidatePath("/dashboard");
  return { ok: true, id };
}

export async function updateTrip(id: string, input: z.input<typeof tripUpdateSchema>, spaceOnly = false): Promise<PostResult> {
  if (!z.guid().safeParse(id).success) return { ok: false, error: "invalid" };
  const user = await activeUser();
  if (!user) return { ok: false, error: "signed_out" };
  const supabase = await createClient();
  let patch: Partial<import("@/types/database").TripRow>;
  if (spaceOnly) {
    const kg = z.coerce.number().positive("Enter the spare space").max(100, "100 kg maximum").safeParse(input.availableKg);
    if (!kg.success) return { ok: false, error: "invalid", fieldErrors: { availableKg: [kg.error.issues[0].message] } };
    patch = { available_kg: kg.data };
  } else {
    const parsed = tripUpdateSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: z.flattenError(parsed.error).fieldErrors };
    const d = parsed.data;
    if (d.departureCity.toLowerCase() === d.destinationCity.toLowerCase()) {
      return { ok: false, error: "invalid", fieldErrors: { destinationCity: ["Choose a different destination"] } };
    }
    patch = {
      departure_city: d.departureCity,
      destination_city: d.destinationCity,
      flight_date: d.flightDate,
      airline: d.airline || null,
      available_kg: d.availableKg,
      price_per_kg: d.pricePerKg,
      currency: d.currency,
      traveller_note: d.travellerNote || null,
    };
  }
  const { data, error } = await supabase.from("trips").update(patch).eq("id", id).eq("traveler_id", user.id).select("id").maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "generic" };
  revalidatePath("/dashboard");
  revalidatePath("/live-journeys");
  return { ok: true, id };
}

export async function cancelPost(kind: "item" | "trip", id: string): Promise<PostResult> {
  if (!z.guid().safeParse(id).success || !["item", "trip"].includes(kind)) return { ok: false, error: "invalid" };
  const user = await activeUser();
  if (!user) return { ok: false, error: "signed_out" };
  const supabase = await createClient();
  const { data, error } =
    kind === "item"
      ? await supabase.from("items").update({ status: "cancelled" }).eq("id", id).eq("sender_id", user.id).select("id").maybeSingle()
      : await supabase.from("trips").update({ status: "cancelled" }).eq("id", id).eq("traveler_id", user.id).select("id").maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "generic" };
  revalidatePath("/dashboard");
  revalidatePath("/live-journeys");
  return { ok: true, id };
}

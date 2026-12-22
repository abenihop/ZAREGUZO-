/**
 * Development seed: hubs, test accounts, open trips and items.
 *   SEED_ALLOW=1 SEED_PASSWORD='choose-a-strong-one' npm run seed
 * Safe to run more than once. Test accounts use @example.com addresses —
 * delete them before launch (Supabase → Authentication → Users).
 */
import { scriptClient } from "./_client";
import type { CurrencyCode, UserRole } from "../types/database";

const supabase = scriptClient();

const HUBS = [
  { name: "Zareguzo Hub — London", type: "owned_hub", city: "London", country: "United Kingdom", opening_hours: "Mon–Sat 09:00–19:00" },
  { name: "Zareguzo Partner — Manchester", type: "partner_shop", city: "Manchester", country: "United Kingdom", opening_hours: "Mon–Sat 10:00–18:00" },
  { name: "Zareguzo Partner — Birmingham", type: "partner_shop", city: "Birmingham", country: "United Kingdom", opening_hours: "Mon–Sat 10:00–18:00" },
  { name: "Zareguzo Partner — Leeds", type: "partner_shop", city: "Leeds", country: "United Kingdom", opening_hours: "Mon–Sat 10:00–18:00" },
  { name: "Zareguzo Partner — Glasgow", type: "partner_shop", city: "Glasgow", country: "United Kingdom", opening_hours: "Mon–Sat 10:00–18:00" },
  { name: "Zareguzo Partner — DMV", type: "partner_shop", city: "Washington DC", country: "United States", opening_hours: "Mon–Sat 10:00–18:00" },
  { name: "Zareguzo Hub — Addis Ababa", type: "owned_hub", city: "Addis Ababa", country: "Ethiopia", opening_hours: "Mon–Sat 08:30–18:30" },
] as const;

type SeedUser = { key: string; email: string; fullName: string; role: UserRole; country: string; approved?: boolean };

const USERS: SeedUser[] = [
  { key: "dawit", email: "traveler.london@example.com", fullName: "Dawit Tesfaye", role: "traveler", country: "United Kingdom", approved: true },
  { key: "kalkidan", email: "traveler.dc@example.com", fullName: "Kalkidan Abebe", role: "traveler", country: "United States", approved: true },
  { key: "yonas", email: "traveler.dubai@example.com", fullName: "Yonas Mekonnen", role: "traveler", country: "United Arab Emirates", approved: true },
  { key: "meron", email: "traveler.uk@example.com", fullName: "Meron Girma", role: "traveler", country: "United Kingdom", approved: true },
  { key: "selam", email: "sender.one@example.com", fullName: "Selam Haile", role: "sender", country: "United Kingdom", approved: true },
  { key: "abel", email: "sender.two@example.com", fullName: "Abel Tadesse", role: "sender", country: "United States", approved: true },
  { key: "hana", email: "hub.addis@example.com", fullName: "Hana Wolde", role: "hub_staff", country: "Ethiopia" },
];

const day = (offset: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

type SeedTrip = { traveler: string; from: string; to: string; inDays: number; kg: number; price: number; currency: CurrencyCode; airline: string };

const TRIPS: SeedTrip[] = [
  { traveler: "dawit", from: "London", to: "Addis Ababa", inDays: 0, kg: 15, price: 8, currency: "GBP", airline: "Direct flight" },
  { traveler: "meron", from: "London", to: "Addis Ababa", inDays: 2, kg: 10, price: 7, currency: "GBP", airline: "Via Istanbul" },
  { traveler: "kalkidan", from: "Washington DC", to: "Addis Ababa", inDays: 1, kg: 20, price: 10, currency: "USD", airline: "Direct flight" },
  { traveler: "meron", from: "Manchester", to: "London Heathrow", inDays: 0, kg: 5, price: 5, currency: "GBP", airline: "Rail" },
  { traveler: "dawit", from: "Birmingham", to: "London Heathrow", inDays: 1, kg: 5, price: 5, currency: "GBP", airline: "Rail" },
  { traveler: "yonas", from: "Dubai", to: "Addis Ababa", inDays: 1, kg: 12, price: 35, currency: "AED", airline: "Direct flight" },
  { traveler: "meron", from: "Glasgow", to: "Addis Ababa", inDays: 4, kg: 8, price: 9, currency: "GBP", airline: "Via London" },
];

async function findUserIdByEmail(email: string): Promise<string | null> {
  const { data } = await supabase.from("users").select("id").eq("email", email).maybeSingle();
  return data?.id ?? null;
}

async function ensureUser(u: SeedUser, password: string): Promise<string> {
  let id = await findUserIdByEmail(u.email);
  if (!id) {
    const { data, error } = await supabase.auth.admin.createUser({
      email: u.email,
      password,
      email_confirm: true,
      user_metadata: { full_name: u.fullName, role: u.role === "hub_staff" ? "sender" : u.role, country: u.country },
    });
    if (error) throw new Error(`createUser ${u.email}: ${error.message}`);
    id = data.user.id;
  }
  const { error } = await supabase
    .from("users")
    .update({
      role: u.role,
      full_name: u.fullName,
      country: u.country,
      ...(u.approved
        ? { kyc_status: "approved" as const, visa_status_confirmed: true, route_document_valid_confirmed: true }
        : {}),
    })
    .eq("id", id);
  if (error) throw new Error(`update ${u.email}: ${error.message}`);
  return id;
}

async function main() {
  if (process.env.SEED_ALLOW !== "1") {
    console.error("Refusing to seed: set SEED_ALLOW=1 (development/staging projects only).");
    process.exit(1);
  }
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 10) {
    console.error("Set SEED_PASSWORD (10+ characters) for the test accounts.");
    process.exit(1);
  }

  // Hubs
  const { error: hubError } = await supabase.from("hubs").upsert(
    HUBS.map((h) => ({ ...h, address: `Address to be confirmed, ${h.city}`, status: "active" as const })),
    { onConflict: "name", ignoreDuplicates: true },
  );
  if (hubError) throw hubError;
  console.log(`✓ ${HUBS.length} hubs`);

  // Users
  const ids: Record<string, string> = {};
  for (const u of USERS) ids[u.key] = await ensureUser(u, password);
  console.log(`✓ ${USERS.length} test accounts (password from SEED_PASSWORD)`);

  // Hub staff → Addis hub
  await supabase.from("hubs").update({ staff_user_ids: [ids.hana] }).eq("name", "Zareguzo Hub — Addis Ababa");

  // Trips (skip ones that already exist)
  let created = 0;
  for (const t of TRIPS) {
    const flight_date = day(t.inDays);
    const { data: existing } = await supabase
      .from("trips")
      .select("id")
      .eq("traveler_id", ids[t.traveler])
      .eq("departure_city", t.from)
      .eq("flight_date", flight_date)
      .maybeSingle();
    if (existing) continue;
    const { error } = await supabase.from("trips").insert({
      traveler_id: ids[t.traveler],
      departure_city: t.from,
      destination_city: t.to,
      flight_date,
      airline: t.airline,
      available_kg: t.kg,
      price_per_kg: t.price,
      currency: t.currency,
    });
    if (error) throw new Error(`trip ${t.from}: ${error.message}`);
    created++;
  }
  console.log(`✓ ${created} new trips`);

  // Items
  const items = [
    { sender_id: ids.selam, description: "Gift box: clothes and coffee for family", weight_kg: 3, preferred_date: day(2) },
    { sender_id: ids.abel, description: "Signed legal documents (A4 envelope)", weight_kg: 0.5, preferred_date: day(1) },
  ];
  for (const item of items) {
    const { data: existing } = await supabase
      .from("items")
      .select("id")
      .eq("sender_id", item.sender_id)
      .eq("description", item.description)
      .maybeSingle();
    if (existing) continue;
    const { error } = await supabase
      .from("items")
      .insert({ ...item, destination_city: "Addis Ababa", prohibited_items_ack: true, declared_value: 50 });
    if (error) throw new Error(`item: ${error.message}`);
  }
  console.log("✓ items");
  console.log("Done. Test accounts:", USERS.map((u) => `${u.email} (${u.role})`).join(", "));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

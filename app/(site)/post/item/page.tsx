import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { ItemForm } from "@/components/post/ItemForm";
import { StaffNotice } from "@/components/post/StaffNotice";
import { KycGate } from "@/components/post/KycGate";
import { isMember } from "@/lib/auth/member";
import { createClient } from "@/lib/supabase/server";

export const generateMetadata = localizedMetadata({ title: "Send an item", robots: { index: false } }, "meta.titles.postItem");

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v.slice(0, 80) : undefined);

export default async function PostItemPage({ searchParams }: PageProps<"/post/item">) {
  const sp = await searchParams;
  const user = await requireUser(`/post/item?${new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string"))}`);
  const isStaff = !isMember(user.profile);
  const { t } = await getTranslations();
  const tripId = str(sp.trip);
  const again = !isStaff && user.profile.kyc_status === "approved" ? await loadSendAgain(user.id, str(sp.again), str(sp.recipient)) : null;
  // Posting from a traveller's trip: start from that trip's route and date, so the item fits it.
  const trip = isId(tripId) && !again ? (await (await createClient()).from("trips").select("departure_city, destination_city, flight_date").eq("id", tripId!).maybeSingle()).data : null;

  return (
    <section className="container-page py-12 lg:py-16">
      <div className="mx-auto max-w-2xl">
        <h1 className="h1-page">{t("post.item.title")}</h1>
        <p className="mt-2 text-ink-muted">{t("post.item.subtitle")}</p>
        <div className="mt-8 rounded-card border border-line bg-white p-5 sm:p-8">
          {isStaff ? (
            <StaffNotice next="/post/item" />
          ) : user.profile.kyc_status !== "approved" ? (
            <KycGate t={t} kind="item" profile={user.profile} />
          ) : (
            <ItemForm
              userId={user.id}
              tripId={tripId && /^[0-9a-f-]{36}$/i.test(tripId) ? tripId : undefined}
              defaults={{ from: str(sp.from) ?? trip?.departure_city, to: str(sp.to) ?? trip?.destination_city, date: str(sp.date) ?? trip?.flight_date, kg: str(sp.kg), heavy: str(sp.size) === "xl" }}
              prefill={again?.item}
              recipient={again?.recipient}
              savedRecipients={again?.saved}
            />
          )}
        </div>
      </div>
    </section>
  );
}

const isId = (v?: string) => Boolean(v && /^[0-9a-f-]{36}$/i.test(v));

/** "Send again": copies an earlier delivered booking (or a saved recipient) into a new draft. Nothing is saved until the sender posts. */
async function loadSendAgain(userId: string, matchId?: string, recipientId?: string) {
  if (!isId(matchId) && !isId(recipientId)) return null;
  const supabase = await createClient();
  const { data: saved } = await supabase.from("saved_recipients").select("id, full_name, phone, email").eq("user_id", userId).order("last_used_at", { ascending: false }).limit(20);
  let item: { description: string; weight_kg: number; departure_city: string | null; destination_city: string; declared_value: number | null; photo_urls: string[]; sender_note: string | null } | undefined;
  let recipient: { name: string; phone: string; email: string } | null = null;
  if (isId(matchId)) {
    const { data: m } = await supabase.from("matches").select("id, item_id, trip_id, sender_id, status").eq("id", matchId!).maybeSingle();
    if (m && m.sender_id === userId && m.status === "delivered") {
      const { data: it } = await supabase.from("items").select("description, weight_kg, departure_city, destination_city, declared_value, photo_urls, sender_note").eq("id", m.item_id).maybeSingle();
      if (it) {
        // Older items didn't store where they left from: use the trip they flew on.
        let from = it.departure_city;
        if (!from) from = (await supabase.from("trips").select("departure_city").eq("id", m.trip_id).maybeSingle()).data?.departure_city ?? null;
        item = { ...it, departure_city: from, photo_urls: it.photo_urls ?? [] };
      }
      const { data: r } = await supabase.rpc("get_match_recipient", { p_match: m.id });
      const rr = r as { full_name?: string; phone?: string; email?: string | null } | null;
      if (rr?.full_name && rr.phone) recipient = { name: rr.full_name, phone: rr.phone, email: rr.email ?? "" };
    }
  }
  if (isId(recipientId)) {
    const s = (saved ?? []).find((x) => x.id === recipientId);
    if (s) recipient = { name: s.full_name, phone: s.phone, email: s.email ?? "" };
  }
  if (!item && !recipient) return null;
  return {
    // Without an earlier item, a recipient alone still opens the form in "send again" mode.
    item: item ?? { description: "", weight_kg: "" as unknown as number, departure_city: null, destination_city: "Addis Ababa", declared_value: null, photo_urls: [], sender_note: null },
    recipient,
    saved: saved ?? [],
  };
}

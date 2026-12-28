import type { SupportTopic } from "@/types/database";

export const SUPPORT_TOPICS = ["payment", "handover", "item", "booking", "account", "other"] as const satisfies readonly SupportTopic[];

/** English topic names, for the admin area and team emails. */
export const TOPIC_LABEL: Record<SupportTopic, string> = {
  payment: "Payment",
  handover: "Drop-off or collection",
  item: "Item or parcel",
  booking: "Booking",
  account: "Account or ID check",
  other: "Other",
};

export const bookingRef = (id: string | null) => (id ? `ZG-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}` : "—");

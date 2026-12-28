import type { CancellationReason } from "@/types/database";

export const CANCEL_REASONS = ["plans_changed", "flight_changed", "item_not_ready", "other_person", "other"] as const satisfies readonly CancellationReason[];

/** Only the traveller can refuse a parcel after checking it at the direct handover. */
export const TRAVELLER_CANCEL_REASONS = ["parcel_refused", ...CANCEL_REASONS] as const satisfies readonly CancellationReason[];

export const ALL_CANCEL_REASONS = TRAVELLER_CANCEL_REASONS;
export const needsDetails = (r: CancellationReason) => r === "other" || r === "parcel_refused";

import type { CancellationReason } from "@/types/database";

export const CANCEL_REASONS = ["plans_changed", "flight_changed", "item_not_ready", "other_person", "other"] as const satisfies readonly CancellationReason[];

import type { UserRow } from "@/types/database";

/**
 * One account for sending and travelling: `role` ("sender" / "traveler") is
 * only the member's preferred starting view. Both can post items and trips.
 */
export const isMember = (p: Pick<UserRow, "role"> | null | undefined) => p?.role === "sender" || p?.role === "traveler";

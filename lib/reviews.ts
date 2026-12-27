/** Quick tags a reviewer can add, by who is being reviewed. */
export const SENDER_TAGS = ["packed_well", "on_time", "easy_to_reach", "as_described", "friendly"] as const;
export const TRAVELLER_TAGS = ["on_time", "careful", "good_updates", "friendly"] as const;
export const REVIEW_TAGS = ["packed_well", "on_time", "easy_to_reach", "as_described", "friendly", "careful", "good_updates"] as const;
export type ReviewTag = (typeof REVIEW_TAGS)[number];

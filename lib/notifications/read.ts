import "server-only";
import type { createClient } from "@/lib/supabase/server";

/** Reading the chat clears its "new message" notifications. Never throws. */
export async function markChatNotificationsRead(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, matchId: string) {
  await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", userId)
    .eq("type", "new_message")
    .eq("is_read", false)
    .eq("metadata->>match_id", matchId)
    .then(() => undefined, () => undefined);
}

import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { ManualPaymentProvider } from "@/lib/payments/manual-provider";
import { loadContext } from "./notify";

/** Messages unread this long trigger an email; at most one email per conversation per person per hour. */
export const UNREAD_MINUTES = 15;
export const THROTTLE_MINUTES = 60;

type Group = { match_id: string; recipient_id: string; author_id: string; count: number };

const first = (name: string) => name.split(" ")[0] || name;

/** Emails people about chat messages they haven't read. No message text is included. Never throws. */
export async function notifyUnreadChats() {
  try {
    const { data, error } = await createAdminClient().rpc("claim_unread_chat_emails", { p_minutes: UNREAD_MINUTES, p_throttle_minutes: THROTTLE_MINUTES });
    if (error) throw new Error(error.message);
    const groups = (data as unknown as Group[]) ?? [];
    let sent = 0;
    for (const g of groups) {
      try {
        const ctx = await loadContext(g.match_id);
        if (!ctx) continue;
        const recipient = g.recipient_id === ctx.sender.id ? ctx.sender : ctx.traveller;
        const author = g.author_id === ctx.sender.id ? ctx.sender : ctx.traveller;
        const r = await sendEmail({
          template: "chat_unread",
          to: recipient.email,
          userId: recipient.id,
          data: {
            name: first(recipient.full_name ?? ""),
            from: first(author.full_name ?? "") || "Your Zareguzo contact",
            count: String(g.count),
            route: ctx.route,
            reference: ManualPaymentProvider.referenceFor(g.match_id),
            matchUrl: `${ctx.matchUrl}#chat`,
          },
        });
        if (r.ok) sent += 1;
      } catch (e) {
        console.error("[chat-emails] failed", g.match_id, e);
      }
    }
    return { chatEmails: sent, conversations: groups.length };
  } catch (e) {
    console.error("[chat-emails] claim failed", e);
    return { chatEmails: 0, conversations: 0 };
  }
}

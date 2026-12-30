"use client";

import { Spinner } from "@/components/ui/BusyText";
import { toast, toastError } from "@/lib/toast";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { Send, ShieldAlert } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { cityName } from "@/components/journeys/JourneyCard";
import type { MessageKey } from "@/lib/i18n/translate";
import { fetchMessages, sendMessage } from "@/lib/marketplace/match-actions";
import { createClient } from "@/lib/supabase/client";
import type { CurrencyCode, MessageRow } from "@/types/database";
import { formatKg, formatMoney } from "@/lib/format";

/** Polling is only a safety net: fast while the live connection is down, slow once it's up. */
const POLL_OFFLINE_MS = 5000;
const POLL_LIVE_MS = 15000;

const merge = (list: MessageRow[], add: MessageRow[]) => {
  const byId = new Map(list.map((m) => [m.id, m]));
  for (const m of add) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.sent_at.localeCompare(b.sent_at));
};

/**
 * In-platform chat for one booking. New messages arrive instantly through
 * Supabase Realtime (row level security still decides who receives what);
 * if the live connection drops, it falls back to fetching every few seconds.
 * The database masks phone numbers and emails until contact details are revealed.
 */
export function Chat({
  matchId,
  me,
  otherName,
  initial,
  closed,
  revealed,
}: {
  matchId: string;
  me: string;
  otherName: string;
  initial: MessageRow[];
  closed: boolean;
  revealed: boolean;
}) {
  const { t, locale } = useLanguage();
  const [messages, setMessages] = useState(initial);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const list = useRef<HTMLOListElement>(null);

  const [live, setLive] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const refresh = useCallback(async () => {
    const r = await fetchMessages(matchId);
    if (r.ok && r.data) setMessages((m) => merge(m, r.data!));
  }, [matchId]);

  // Live updates: each new message for this booking arrives as soon as it's saved.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`match-chat-${matchId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `match_id=eq.${matchId}` }, (payload) => {
        setMessages((m) => merge(m, [payload.new as MessageRow]));
      })
      // A content-free "new message" ping from the other person's browser: fetch through the secure path.
      .on("broadcast", { event: "new-message" }, () => {
        refresh();
      })
      .subscribe((status, err) => {
        if (err) console.warn("[chat] live connection:", status, err.message);
        const up = status === "SUBSCRIBED";
        setLive(up);
        if (up) refresh(); // catch anything sent while connecting
      });
    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [matchId, refresh]);

  // Safety net, and catch-up when the tab comes back into view.
  useEffect(() => {
    const id = window.setInterval(() => document.visibilityState === "visible" && refresh(), live ? POLL_LIVE_MS : POLL_OFFLINE_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, live]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [messages.length]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    setError(undefined);
    const r = await sendMessage({ matchId, body });
    setSending(false);
    if (r.ok && r.data) {
      setMessages((m) => merge(m, [r.data!]));
      setBody("");
      toast("toast.messageSent");
      channelRef.current?.send({ type: "broadcast", event: "new-message", payload: {} }).catch(() => undefined);
    } else {
      setError(t("auth.errors.generic"));
      toastError();
    }
  }

  // System lines are stored with an event name so each person reads them in their own language.
  function systemText(m: MessageRow): string {
    const d = m.system_data ?? {};
    switch (m.system_event) {
      case "booking_created": return t("chat.sys.bookingCreated");
      case "request_sent": return t("chat.sys.requestSent");
      case "request_accepted":
        return t("chat.sys.requestAccepted", { kg: formatKg(Number(d.kg ?? 0)), price: d.currency ? formatMoney(Number(d.amount ?? 0), d.currency as CurrencyCode, locale) : String(d.amount ?? "") });
      case "request_declined": return t("chat.sys.requestDeclined");
      case "request_expired": return t("chat.sys.requestExpired");
      case "request_withdrawn": return t("chat.sys.requestWithdrawn");
      case "payment_received": return t("chat.sys.paymentReceived");
      case "handed": return t("chat.sys.handedToTraveller", { name: d.name ?? "" });
      case "flying": return t("chat.sys.flying", { city: d.city ? cityName(t, d.city) : "" });
      case "arrived_hub": return t("chat.sys.arrivedHub", { hub: d.hub ?? "" });
      case "delivered": return d.name ? t("chat.sys.deliveredNamed", { name: d.name }) : t("chat.sys.delivered");
      case "payment_released": return t("chat.sys.paymentReleased", { name: d.name ?? "" });
      case "dispute_opened": return t("chat.sys.disputeOpened");
      case "dispute_resolved": return t("chat.sys.disputeResolved", { outcome: t(`match.dispute.outcomes.${d.outcome ?? "closed"}` as MessageKey) });
      case "cancelled": return t("chat.sys.cancelled");
      default: return m.body;
    }
  }

  const time = (iso: string) =>
    new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  return (
    <div className="flex flex-col">
      {!revealed && (
        <p className="mb-3 flex items-start gap-2 rounded-lg bg-info-bg px-3 py-2 text-sm text-info">
          <ShieldAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          {t("match.chat.maskedNote")}
        </p>
      )}
      <p className="mb-2 flex items-center gap-2 text-xs text-ink-muted" aria-live="polite">
        <span aria-hidden className={`h-2 w-2 rounded-full ${live ? "bg-success" : "bg-ink-muted/50"}`} />
        {live ? t("match.chat.live") : t("match.chat.connecting")}
      </p>
      <ol ref={list} aria-live="polite" className="max-h-96 min-h-40 space-y-3 overflow-y-auto rounded-lg border border-line bg-surface p-3">
        {messages.length === 0 && <li className="py-8 text-center text-sm text-ink-muted">{t("match.chat.empty")}</li>}
        {messages.map((m) => {
          if (m.system_event) {
            return (
              <li key={m.id} className="flex justify-center" data-testid="chat-system">
                <span className="max-w-[90%] rounded-full bg-line px-3 py-1.5 text-center text-[13px] leading-snug text-ink-muted" title={time(m.sent_at)}>
                  {systemText(m)}
                </span>
              </li>
            );
          }
          const mine = m.sender_id === me;
          return (
            <li key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
              <div className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 ${mine ? "bg-brand-600 text-white" : "border border-line bg-white"}`}>
                {m.body}
              </div>
              <span className="mt-1 text-xs text-ink-muted">
                {mine ? t("match.chat.you") : otherName} · {time(m.sent_at)}
                {m.contains_contact_info && ` · ${t("match.chat.masked")}`}
              </span>
            </li>
          );
        })}
      </ol>
      {closed ? (
        <p className="mt-3 text-sm text-ink-muted">{t("match.chat.closed")}</p>
      ) : (
        <form onSubmit={onSubmit} className="mt-3 flex gap-2">
          <label htmlFor="chat-body" className="sr-only">
            {t("match.chat.placeholder")}
          </label>
          <input
            id="chat-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={2000}
            placeholder={t("match.chat.placeholder")}
            autoComplete="off"
            className="field-input"
          />
          <button type="submit" disabled={sending || !body.trim()} aria-busy={sending || undefined} className="btn-secondary shrink-0 px-4" aria-label={t("match.chat.send")}>
            {sending ? <Spinner className="h-5 w-5" /> : <Send aria-hidden className="h-5 w-5" />}
            <span className="hidden sm:inline">{t("match.chat.send")}</span>
          </button>
        </form>
      )}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

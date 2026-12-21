"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Send, ShieldAlert } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { fetchMessages, sendMessage } from "@/lib/marketplace/match-actions";
import type { MessageRow } from "@/types/database";

const POLL_MS = 5000;

/**
 * In-platform chat for one booking. New messages are fetched every few
 * seconds while the tab is visible. The database masks phone numbers and
 * emails until contact details are revealed.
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

  const refresh = useCallback(async () => {
    const r = await fetchMessages(matchId);
    if (r.ok && r.data) setMessages(r.data);
  }, [matchId]);

  useEffect(() => {
    const id = window.setInterval(() => document.visibilityState === "visible" && refresh(), POLL_MS);
    return () => window.clearInterval(id);
  }, [refresh]);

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
      setMessages((m) => [...m, r.data!]);
      setBody("");
    } else setError(t("auth.errors.generic"));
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
      <ol ref={list} aria-live="polite" className="max-h-96 min-h-40 space-y-3 overflow-y-auto rounded-lg border border-line bg-surface p-3">
        {messages.length === 0 && <li className="py-8 text-center text-sm text-ink-muted">{t("match.chat.empty")}</li>}
        {messages.map((m) => {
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
          <button type="submit" disabled={sending || !body.trim()} className="btn-primary shrink-0 px-4" aria-label={t("match.chat.send")}>
            <Send aria-hidden className="h-5 w-5" />
            <span className="hidden sm:inline">{t("match.chat.send")}</span>
          </button>
        </form>
      )}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

"use client";

import { BusyText } from "@/components/ui/BusyText";
import { useDeferredValue, useMemo, useState, useTransition } from "react";
import { BookOpen } from "lucide-react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "@/components/auth/AuthShell";
import { createTicket } from "@/lib/support/actions";
import { SUPPORT_TOPICS } from "@/lib/support/topics";
import type { MessageKey } from "@/lib/i18n/translate";
import { searchHelpIndex, type HelpIndexItem } from "@/lib/help/search";
import { ArticleLink } from "@/components/help/HelpSearch";

type Booking = { id: string; label: string };

export function NewTicketForm({ bookings, defaultBooking, helpIndex = [] }: { bookings: Booking[]; defaultBooking?: string; helpIndex?: HelpIndexItem[] }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [topic, setTopic] = useState<(typeof SUPPORT_TOPICS)[number]>(defaultBooking ? "booking" : "payment");
  const [matchId, setMatchId] = useState(defaultBooking ?? "");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  // Suggest help articles that match the subject, so simple questions get an answer straight away.
  const lookup = useDeferredValue(subject.trim());
  const suggestions = useMemo(() => (lookup.length >= 3 ? searchHelpIndex(helpIndex, lookup, 3) : []), [helpIndex, lookup]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await createTicket({ topic, subject, message, matchId });
      if (!r.ok) return setError(t(`support.errors.${r.error}` as MessageKey));
      router.push(`/dashboard/support/${r.id}`);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4" id="new-request">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      <div className="grid gap-4 lg:gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="topic" className="field-label">{t("support.topic")}</label>
          <select id="topic" value={topic} onChange={(e) => setTopic(e.target.value as typeof topic)} className="field-input">
            {SUPPORT_TOPICS.map((k) => (
              <option key={k} value={k}>{t(`support.topics.${k}` as MessageKey)}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="booking" className="field-label">{t("support.booking")}</label>
          <select id="booking" value={matchId} onChange={(e) => setMatchId(e.target.value)} className="field-input">
            <option value="">{t("support.bookingNone")}</option>
            {bookings.map((b) => (
              <option key={b.id} value={b.id}>{b.label}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="subject" className="field-label">{t("support.subject")}</label>
        <input id="subject" required minLength={3} maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={t("support.subjectPlaceholder")} className="field-input" />
      </div>
      {suggestions.length > 0 && (
        <div className="rounded-card border border-brand-500/20 bg-tint-blue p-4" data-testid="ticket-suggestions">
          <p className="flex items-center gap-2 font-bold text-ink">
            <BookOpen aria-hidden className="h-5 w-5 shrink-0 text-brand-600" /> {t("helpCentre.suggestTitle")}
          </p>
          <p className="mt-1 text-sm text-ink-muted">{t("helpCentre.suggestNote")}</p>
          <ul className="mt-3 grid gap-2">
            {suggestions.map((a) => (
              <li key={a.slug}>
                <ArticleLink item={a} newTab />
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <label htmlFor="message" className="field-label">{t("support.message")}</label>
        <textarea id="message" required minLength={2} maxLength={4000} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t("support.messagePlaceholder")} className="field-input py-3" />
      </div>
      <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto sm:px-8">
        <BusyText busy={pending} busyText={t("support.sending")}>{t("support.submit")}</BusyText>
      </button>
    </form>
  );
}

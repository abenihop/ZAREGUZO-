import type { SupportMessageRow } from "@/types/database";

/** The conversation, oldest first. `you` and `team` are the labels to show. */
export function Thread({ messages, you, team, date }: { messages: SupportMessageRow[]; you: string; team: string; date: (iso: string) => string }) {
  return (
    <ol className="space-y-3" data-testid="support-thread">
      {messages.map((m) => (
        <li key={m.id} className={`flex ${m.from_team ? "justify-start" : "justify-end"}`}>
          <div className={`max-w-[85%] rounded-card px-4 py-3 ${m.from_team ? "bg-brand-50 ring-1 ring-brand-500/20" : "bg-surface ring-1 ring-line"}`}>
            <p className="text-xs font-bold text-ink-muted">
              {m.from_team ? team : you} · {date(m.created_at)}
            </p>
            <p className="mt-1 whitespace-pre-line break-words">{m.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

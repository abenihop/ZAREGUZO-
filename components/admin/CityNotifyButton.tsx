"use client";

import { useState, useTransition } from "react";
import { Mail } from "lucide-react";
import { BusyText } from "@/components/ui/BusyText";
import { notifyCityRoute } from "@/lib/city-requests/actions";
import { toast, toastError } from "@/lib/toast";

/** Admin: email everyone waiting for a route that it's open. */
export function CityNotifyButton({ from, to, people, suggestedLink }: { from: string; to: string; people: number; suggestedLink: string }) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState(suggestedLink);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fallback = `/live-journeys?${new URLSearchParams({ from, to })}`;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-secondary mt-2 w-full gap-2 sm:w-auto" data-testid="city-notify-open">
        <Mail aria-hidden className="h-4 w-4" /> Route is open: email {people === 1 ? "1 person" : `${people} people`}
      </button>
    );
  }
  return (
    <form
      className="mt-3 rounded-card border border-line bg-surface p-4"
      onSubmit={(e) => {
        e.preventDefault();
        setMsg(null);
        start(async () => {
          const r = await notifyCityRoute({ from, to, link });
          if (r.ok) toast("toast.saved");
          else {
            setMsg(r.error);
            toastError();
          }
        });
      }}
    >
      <label htmlFor={`link-${from}-${to}`} className="field-label">Link in the email (optional)</label>
      <input
        id={`link-${from}-${to}`}
        value={link}
        onChange={(e) => setLink(e.target.value)}
        placeholder={fallback}
        className="field-input font-mono text-sm"
        maxLength={300}
      />
      <p className="mt-1 text-sm text-ink-muted">A page on this site, starting with /. Left empty, it opens {suggestedLink || fallback}.</p>
      <p className="mt-3 text-sm">
        Each of the {people === 1 ? "1 person" : `${people} people`} waiting for <strong>{from} → {to}</strong> gets one email saying the route is open. This can&apos;t be undone.
      </p>
      {msg && <p role="alert" className="mt-2 font-medium text-danger">{msg}</p>}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto" data-testid="city-notify-send">
          <BusyText busy={pending} busyText="Sending…">Send the emails</BusyText>
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-secondary w-full sm:w-auto">Cancel</button>
      </div>
    </form>
  );
}

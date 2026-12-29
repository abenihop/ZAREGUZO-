"use client";

import { BusyText } from "@/components/ui/BusyText";
import { useState, useTransition } from "react";
import { FormAlert } from "@/components/auth/AuthShell";
import { sendTestText } from "@/lib/text/admin-actions";

export function TextTester({ live, providerLabel }: { live: boolean; providerLabel: string }) {
  const [msg, setMsg] = useState<{ tone: "success" | "error" | "info"; text: string }>();
  const [pending, start] = useTransition();
  return (
    <form
      className="card space-y-3 bg-white p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start(async () => {
          const r = await sendTestText({ phone: String(f.get("phone") ?? ""), channel: f.get("channel") === "whatsapp" ? "whatsapp" : "sms" });
          setMsg(
            r.status === "sent"
              ? { tone: "success", text: "Sent." }
              : r.status === "skipped"
                ? { tone: "info", text: `Skipped: ${r.reason}.` }
                : { tone: "error", text: `Failed: ${r.reason}` },
          );
        });
      }}
    >
      <p className="text-sm text-ink-muted">Provider: <strong className="text-ink">{providerLabel}</strong>{live ? "" : " (texts are logged as skipped until one is connected)"}</p>
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
        <div>
          <label htmlFor="tt-phone" className="field-label">Mobile number</label>
          <input id="tt-phone" name="phone" type="tel" required placeholder="+44 7700 900123" className="field-input" />
        </div>
        <div>
          <label htmlFor="tt-channel" className="field-label">Channel</label>
          <select id="tt-channel" name="channel" className="field-input">
            <option value="sms">SMS</option>
            <option value="whatsapp">WhatsApp</option>
          </select>
        </div>
        <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto"><BusyText busy={pending} busyText={"Sending…"}>{"Send test text"}</BusyText></button>
      </div>
    </form>
  );
}

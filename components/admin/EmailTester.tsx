"use client";

import { BusyText } from "@/components/ui/BusyText";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FormAlert } from "@/components/auth/AuthShell";

export function EmailTester({ templates, defaultTo }: { templates: readonly string[]; defaultTo: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string }>();
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setPending(true);
    setMsg(undefined);
    try {
      const res = await fetch("/api/emails/test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ template: f.get("template"), to: f.get("to") || undefined, locale: f.get("locale") }),
      });
      const body = await res.json().catch(() => ({}));
      setMsg(res.ok ? { tone: "success", text: `Sent (Resend id ${body.id ?? "—"}).` } : { tone: "error", text: body.error ?? `Failed (${res.status}).` });
    } catch {
      setMsg({ tone: "error", text: "Network error." });
    } finally {
      setPending(false);
      router.refresh();
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-card border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
      {msg && <div className="sm:col-span-2 lg:col-span-4"><FormAlert tone={msg.tone}>{msg.text}</FormAlert></div>}
      <div>
        <label htmlFor="template" className="field-label">Template</label>
        <select id="template" name="template" className="field-input">
          {templates.map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="locale" className="field-label">Language</label>
        <select id="locale" name="locale" className="field-input">
          <option value="en">English</option>
          <option value="am">አማርኛ</option>
        </select>
      </div>
      <div>
        <label htmlFor="to" className="field-label">Send to</label>
        <input id="to" name="to" type="email" defaultValue={defaultTo} className="field-input" />
      </div>
      <button type="submit" disabled={pending} className="btn-primary w-full"><BusyText busy={pending} busyText={"Sending…"}>{"Send test email"}</BusyText></button>
    </form>
  );
}

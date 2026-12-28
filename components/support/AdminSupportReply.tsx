"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FormAlert } from "@/components/auth/AuthShell";
import { adminReply, adminSetStatus } from "@/lib/support/actions";
import type { SupportStatus } from "@/types/database";

export function AdminSupportReply({ ticketId, status, memberLanguage }: { ticketId: string; status: SupportStatus; memberLanguage: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();

  const send = (close: boolean) =>
    start(async () => {
      setMsg(null);
      const r = await adminReply({ ticketId, message, close });
      if (!r.ok) return setMsg({ tone: "error", text: r.error });
      setMessage("");
      setMsg({ tone: "success", text: close ? "Reply sent and request closed. The member was emailed." : "Reply sent. The member was emailed." });
      router.refresh();
    });

  const setStatus = (s: SupportStatus) =>
    start(async () => {
      const r = await adminSetStatus(ticketId, s);
      setMsg(r.ok ? { tone: "success", text: s === "closed" ? "Request closed." : "Request reopened." } : { tone: "error", text: r.error });
      router.refresh();
    });

  return (
    <div className="card space-y-3 bg-white p-4">
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      <label htmlFor="admin-reply" className="field-label">Reply to the member</label>
      <textarea id="admin-reply" rows={5} maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)} className="field-input py-3" placeholder={`They prefer ${memberLanguage}. They'll get your reply by email.`} />
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button type="button" disabled={pending || message.trim().length < 2} onClick={() => send(false)} className="btn-primary w-full sm:w-auto sm:px-6">
          Send reply
        </button>
        <button type="button" disabled={pending || message.trim().length < 2} onClick={() => send(true)} className="btn-secondary w-full sm:w-auto">
          Send and close
        </button>
        {status === "closed" ? (
          <button type="button" disabled={pending} onClick={() => setStatus("open")} className="btn-secondary w-full sm:w-auto">Reopen</button>
        ) : (
          <button type="button" disabled={pending} onClick={() => setStatus("closed")} className="btn-secondary w-full sm:w-auto">Close without replying</button>
        )}
      </div>
    </div>
  );
}

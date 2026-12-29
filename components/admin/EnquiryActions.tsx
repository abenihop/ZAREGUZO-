"use client";

import { BusyText } from "@/components/ui/BusyText";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateEnquiry } from "@/lib/business/actions";

export function EnquiryActions({ id, status, notes }: { id: string; status: string; notes: string | null }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start(async () => {
          const r = await updateEnquiry(id, String(f.get("status")), String(f.get("notes") ?? ""));
          setMsg(r.ok ? "Saved." : "Couldn't save.");
          if (r.ok) router.refresh();
        });
      }}
    >
      <div>
        <label htmlFor={`st-${id}`} className="field-label">Status</label>
        <select id={`st-${id}`} name="status" defaultValue={status} className="field-input">
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="closed">Closed</option>
        </select>
      </div>
      <div>
        <label htmlFor={`nt-${id}`} className="field-label">Team notes (only admins see these)</label>
        <textarea id={`nt-${id}`} name="notes" rows={3} maxLength={3000} defaultValue={notes ?? ""} className="field-input min-h-24 py-3" />
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto"><BusyText busy={pending} busyText={"Saving…"}>{"Save"}</BusyText></button>
        {msg && <p role="status" className="text-sm font-medium">{msg}</p>}
      </div>
    </form>
  );
}

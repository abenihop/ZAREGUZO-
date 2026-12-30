"use client";

import { BusyText } from "@/components/ui/BusyText";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveHub } from "@/lib/admin/actions";
import { FormAlert } from "@/components/auth/AuthShell";
import type { HubRow } from "@/types/database";

export function HubForm({ hub, staffEmails }: { hub?: HubRow; staffEmails?: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string }>();
  const [pending, start] = useTransition();
  const id = hub?.id ?? "new";

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const v = (k: string) => String(f.get(k) ?? "");
        start(async () => {
          const r = await saveHub({
            id: hub?.id,
            name: v("name"),
            type: v("type") as "partner_shop" | "owned_hub",
            city: v("city"),
            country: v("country"),
            address: v("address"),
            contactPhone: v("contactPhone"),
            openingHours: v("openingHours"),
            status: v("status") as "active" | "inactive",
            staffEmails: v("staffEmails"),
          });
          setMsg(r.ok ? { tone: "success", text: "Saved." } : { tone: "error", text: r.error });
          if (r.ok) {
            if (!hub) (e.target as HTMLFormElement).reset();
            router.refresh();
          }
        });
      }}
    >
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            ["name", "Name", hub?.name],
            ["city", "City", hub?.city],
            ["country", "Country", hub?.country],
            ["contactPhone", "Contact phone", hub?.contact_phone],
            ["address", "Address", hub?.address],
            ["openingHours", "Opening hours", hub?.opening_hours],
          ] as const
        ).map(([name, label, value]) => (
          <div key={name}>
            <label htmlFor={`${id}-${name}`} className="field-label">{label}</label>
            <input id={`${id}-${name}`} name={name} defaultValue={value ?? ""} className="field-input" />
          </div>
        ))}
        <div>
          <label htmlFor={`${id}-type`} className="field-label">Type</label>
          <select id={`${id}-type`} name="type" defaultValue={hub?.type ?? "partner_shop"} className="field-input">
            <option value="partner_shop">Partner shop</option>
            <option value="owned_hub">Zareguzo hub</option>
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-status`} className="field-label">Status</label>
          <select id={`${id}-status`} name="status" defaultValue={hub?.status ?? "active"} className="field-input">
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-staff`} className="field-label">Staff emails</label>
        <textarea id={`${id}-staff`} name="staffEmails" rows={2} defaultValue={staffEmails} className="field-input py-2" placeholder="one@example.com, two@example.com" />
        <span className="field-hint">Accounts must already have the Hub staff role (Users → Change role).</span>
      </div>
      <button type="submit" disabled={pending} className={`${hub ? "btn-secondary" : "btn-primary"} w-full sm:w-auto`}>
        <BusyText busy={pending} busyText={"Saving…"}>{hub ? "Save changes" : "Add hub"}</BusyText>
      </button>
    </form>
  );
}

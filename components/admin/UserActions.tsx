"use client";

import { BusyText } from "@/components/ui/BusyText";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { adminChangeEmail, adminResetPassword, reactivateUser, resetTwoStep, suspendUser } from "@/lib/admin/users";
import { setUserRole } from "@/lib/admin/actions";
import { FormAlert } from "@/components/auth/AuthShell";
import type { AccountStatus, UserRole } from "@/types/database";

type Result = { ok: true } | { ok: false; error: string };

/** One collapsible admin action: optional extra field, a required reason, a confirm button. */
function Action({
  title,
  description,
  button,
  danger,
  extra,
  run,
}: {
  title: string;
  description: string;
  button: string;
  danger?: boolean;
  extra?: (set: (v: string) => void) => React.ReactNode;
  run: (reason: string, extra: string) => Promise<Result>;
}) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string }>();
  const [pending, start] = useTransition();
  const id = title.toLowerCase().replace(/\W+/g, "-");

  return (
    <details className="group rounded-card border border-line bg-white">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-bold">
        {title}
        <span aria-hidden className="text-ink-muted transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="space-y-3 border-t border-line px-4 py-4">
        <p className="text-sm text-ink-muted">{description}</p>
        {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
        {extra?.(setValue)}
        <div>
          <label htmlFor={`${id}-reason`} className="field-label">Reason (required, kept in the audit log)</label>
          <textarea id={`${id}-reason`} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="field-input py-2" />
        </div>
        <button
          type="button"
          disabled={pending || reason.trim().length < 5}
          onClick={() =>
            start(async () => {
              const r = await run(reason, value);
              setMsg(r.ok ? { tone: "success", text: "Done." } : { tone: "error", text: r.error });
              if (r.ok) {
                setReason("");
                router.refresh();
              }
            })
          }
          className={danger ? "btn-secondary w-full border-danger/40 text-danger sm:w-auto" : "btn-primary w-full sm:w-auto"}
        >
          <BusyText busy={pending} busyText={"Working…"}>{button}</BusyText>
        </button>
      </div>
    </details>
  );
}

export function UserActions({ userId, status, role, isSelf, twoStep = false }: { userId: string; status: AccountStatus; role: UserRole; isSelf: boolean; twoStep?: boolean }) {
  if (isSelf) {
    return <p className="rounded-card border border-line bg-surface p-4 text-sm text-ink-muted">This is your own account. Another admin must change its status or role.</p>;
  }
  return (
    <div className="space-y-3">
      {status === "active" ? (
        <>
          <Action
            title="Suspend account"
            description="Signs them out everywhere, blocks login and stops all matching. They get an email with your reason."
            button="Suspend"
            danger
            run={(reason) => suspendUser({ userId, reason, status: "suspended" })}
          />
          <Action
            title="Ban account permanently"
            description="Like a suspension, for serious or repeated breaches."
            button="Ban"
            danger
            run={(reason) => suspendUser({ userId, reason, status: "banned" })}
          />
        </>
      ) : (
        <Action title="Reactivate account" description="Lets them log in and use the platform again." button="Reactivate" run={(reason) => reactivateUser({ userId, reason })} />
      )}
      {twoStep && (
        <Action
          title="Reset two-step login"
          description="Use when an admin has lost the phone with their authenticator app. It removes the app from their account; they scan a new QR code at their next login. They get an email."
          button="Reset two-step login"
          danger
          run={(reason) => resetTwoStep({ userId, reason })}
        />
      )}
      <Action
        title="Send password reset"
        description="Emails a secure reset link through Supabase Auth. Tick the box to make them set a new password at their next login."
        button="Send reset link"
        extra={(set) => (
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" onChange={(e) => set(e.target.checked ? "force" : "")} className="h-5 w-5 accent-brand-600" />
            Require a new password at next login
          </label>
        )}
        run={(reason, extra) => adminResetPassword({ userId, reason, force: extra === "force" })}
      />
      <Action
        title="Change email"
        description="Use when someone has lost access to their email. Both the old and new address are told."
        button="Change email"
        extra={(set) => (
          <div>
            <label htmlFor="new-email" className="field-label">New email</label>
            <input id="new-email" type="email" autoComplete="off" onChange={(e) => set(e.target.value)} className="field-input" />
          </div>
        )}
        run={(reason, extra) => adminChangeEmail({ userId, newEmail: extra, reason })}
      />
      <Action
        title="Change role"
        description="Hub staff can confirm handovers at their hubs. Admins can do everything here."
        button="Change role"
        extra={(set) => (
          <div>
            <label htmlFor="new-role" className="field-label">New role</label>
            <select id="new-role" defaultValue="" onChange={(e) => set(e.target.value)} className="field-input">
              <option value="" disabled>Choose…</option>
              {(["traveler", "sender", "hub_staff", "admin"] as const).filter((r) => r !== role).map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
        )}
        run={(reason, extra) => (extra ? setUserRole({ userId, role: extra as UserRole, reason }) : Promise.resolve({ ok: false, error: "Choose a role" }))}
      />
    </div>
  );
}

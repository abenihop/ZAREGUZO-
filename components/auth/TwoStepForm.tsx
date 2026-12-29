"use client";

import { BusyText } from "@/components/ui/BusyText";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { signOut } from "@/lib/auth/actions";
import { FormAlert } from "@/components/auth/AuthShell";

type Enrolment = { factorId: string; qr: string; secret: string };

const friendly = (msg: string) =>
  /invalid|expired|code/i.test(msg)
    ? "That code didn't work. Check the time on your phone is set automatically, then enter the newest code."
    : /rate|too many/i.test(msg)
      ? "Too many attempts. Wait a minute, then try again."
      : "Something went wrong. Please try again.";

/** Links an authenticator app (setup) or checks its code (verify), then continues to `next`. */
export function TwoStepForm({ mode, next }: { mode: "setup" | "verify"; next: string }) {
  const [enrolment, setEnrolment] = useState<Enrolment | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (mode !== "setup" || started.current) return;
    started.current = true;
    (async () => {
      const supabase = createClient();
      // Remove any half-finished setup from an earlier visit, then start a fresh one.
      const { data: list } = await supabase.auth.mfa.listFactors();
      for (const f of list?.all ?? []) {
        if (f.factor_type === "totp" && f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        issuer: "Zareguzo",
        friendlyName: `Zareguzo admin ${new Date().toISOString().slice(0, 16)}`,
      });
      if (error || !data) return setError("We couldn't start the setup. Refresh the page to try again.");
      setEnrolment({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    })();
  }, [mode]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from your app.");
    setBusy(true);
    const supabase = createClient();
    let factorId = enrolment?.factorId;
    if (mode === "verify") {
      const { data } = await supabase.auth.mfa.listFactors();
      factorId = data?.totp[0]?.id;
    }
    if (!factorId) {
      setBusy(false);
      return setError("Something went wrong. Please refresh the page.");
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (error) {
      setBusy(false);
      setCode("");
      return setError(friendly(error.message));
    }
    // A full page load so the server sees the upgraded session.
    window.location.assign(next);
  }

  const waiting = mode === "setup" && !enrolment && !error;

  return (
    <div className="space-y-5">
      {mode === "setup" && (
        <ol className="space-y-4 text-sm">
          <li>
            <p className="font-bold">1. Install an authenticator app on your phone</p>
            <p className="mt-1 text-ink-muted">For example Google Authenticator, Microsoft Authenticator or 1Password.</p>
          </li>
          <li>
            <p className="font-bold">2. Scan this QR code with the app</p>
            {waiting && <div className="mt-3 h-44 w-44 animate-pulse rounded-card bg-surface" aria-label="Loading QR code" />}
            {enrolment && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG data URL from Supabase */}
                <img src={enrolment.qr} alt="QR code to link your authenticator app" width={176} height={176} className="mt-3 h-44 w-44 rounded-card bg-white p-2 ring-1 ring-line" />
                <p className="mt-3 text-ink-muted">Can&apos;t scan? Choose &quot;Enter a setup key&quot; in the app and type:</p>
                <p className="mt-1 break-all rounded-lg bg-surface px-3 py-2 font-mono text-sm font-semibold tracking-wider" data-testid="totp-secret">
                  {enrolment.secret.replace(/(.{4})/g, "$1 ").trim()}
                </p>
              </>
            )}
          </li>
          <li>
            <p className="font-bold">3. Enter the 6-digit code the app shows</p>
          </li>
        </ol>
      )}

      {error && <FormAlert tone="error">{error}</FormAlert>}

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="code" className="field-label">
            6-digit code
          </label>
          <input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="field-input text-center font-mono text-2xl tracking-[0.4em]"
            disabled={waiting}
          />
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy || waiting}>
          <BusyText busy={busy} busyText={"Checking…"}>{mode === "setup" ? "Turn on two-step login" : "Continue"}</BusyText>
        </button>
      </form>

      <div className="space-y-2 text-sm text-ink-muted">
        {mode === "verify" && <p>Lost your phone? Ask another admin to reset your two-step login in Admin → Users.</p>}
        <form action={signOut}>
          <button type="submit" className="font-semibold text-brand-600 hover:underline">
            Log out
          </button>
        </form>
      </div>
    </div>
  );
}

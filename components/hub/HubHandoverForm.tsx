"use client";

import { BusyText } from "@/components/ui/BusyText";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { confirmHandoverWithCode } from "@/lib/marketplace/match-actions";
import { useT } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "@/components/auth/AuthShell";
import { SignaturePad } from "./SignaturePad";
import type { MessageKey } from "@/lib/i18n/translate";

const ERRORS: Record<string, MessageKey> = {
  invalid_code: "match.errors.invalid_code",
  too_many_attempts: "match.errors.too_many_attempts",
};

export function HubHandoverForm({
  matchId,
  type,
  hubs,
}: {
  matchId: string;
  type: "drop_off" | "collection";
  hubs: { id: string; name: string }[];
}) {
  const t = useT();
  const router = useRouter();
  const [photo, setPhoto] = useState<File | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const camera = useRef<HTMLInputElement>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!photo) return setError(t("hub.errors.photo"));
    if (!signature) return setError(t("hub.errors.signature"));
    setError(undefined);
    setBusy(true);
    try {
      const ext = (photo.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `${matchId}/${crypto.randomUUID()}.${ext}`;
      const { error: up } = await createClient().storage.from("handover-photos").upload(path, photo, { contentType: photo.type, upsert: false });
      if (up) throw up;
      const r = await confirmHandoverWithCode({
        matchId,
        type,
        code: String(f.get("code") ?? ""),
        // Phase 1: drop-off is a direct handover at the origin, so no hub.
        hubId: type === "drop_off" ? undefined : String(f.get("hubId") ?? "") || undefined,
        signature,
        photoPath: path,
        notes: String(f.get("notes") ?? ""),
      });
      if (r.ok) {
        setDone(true);
        router.refresh();
      } else {
        const key = r.error ? ERRORS[r.error] : undefined;
        setError(key ? t(key) : (r.error ?? t("auth.errors.generic")));
      }
    } catch {
      setError(t("hub.errors.upload"));
    } finally {
      setBusy(false);
    }
  }

  if (done) return <FormAlert tone="success">{type === "drop_off" ? t("hub.doneDropOff") : t("hub.doneCollection")}</FormAlert>;

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <FormAlert tone="error">{error}</FormAlert>}
      {type === "drop_off" ? (
        <p className="rounded-lg bg-info-bg px-3 py-2 text-sm text-info">{t("hub.directDropOff")}</p>
      ) : (
        <div>
          <label htmlFor="hubId" className="field-label">{t("hub.atHub")}</label>
          <select id="hubId" name="hubId" className="field-input">
            {hubs.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </div>
      )}
      <div>
        <label htmlFor="code" className="field-label">{type === "drop_off" ? t("hub.codeDropOff") : t("hub.codeCollection")}</label>
        <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required className="field-input text-center font-mono text-2xl tracking-[0.4em]" />
      </div>
      <div>
        <span className="field-label">{t("hub.photo")}</span>
        <button type="button" onClick={() => camera.current?.click()} className="btn-secondary w-full">
          <Camera aria-hidden className="h-5 w-5" /> {photo ? t("hub.retakePhoto") : t("hub.takePhoto")}
        </button>
        <input
          ref={camera}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-label={t("hub.takePhoto")}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && file.size <= 10 * 1024 * 1024) setPhoto(file);
          }}
        />
        {photo && <p className="mt-2 flex items-center gap-1.5 break-all text-sm font-semibold"><CheckCircle2 aria-hidden className="h-4 w-4 shrink-0 text-success" />{photo.name}</p>}
      </div>
      <SignaturePad onChange={setSignature} label={type === "drop_off" ? t("hub.signDropOff") : t("hub.signCollection")} clearLabel={t("hub.clear")} />
      <div>
        <label htmlFor="notes" className="field-label">{t("hub.notes")}</label>
        <textarea id="notes" name="notes" rows={2} maxLength={1000} className="field-input py-2" placeholder={t("hub.notesHint")} />
      </div>
      <button type="submit" disabled={busy} className="btn-primary w-full">
        <BusyText busy={busy} busyText={t("home.quickPost.submitting")}>{type === "drop_off" ? t("hub.confirmDropOff") : t("hub.confirmCollection")}</BusyText>
      </button>
    </form>
  );
}

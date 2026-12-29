"use client";

import { BusyText } from "@/components/ui/BusyText";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";
import { createClient } from "@/lib/supabase/client";
import { prepareImage } from "@/lib/images/prepare";
import { finishRecipientPhoto, startRecipientPhoto } from "@/lib/delivery-photos/actions";

export function RecipientPhotoUpload({ token, count }: { token: string; count: number }) {
  const t = useT();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMsg(undefined);
    try {
      const { file: prepared, mime } = await prepareImage(file, 1600, 0.82);
      const start = await startRecipientPhoto(token, mime);
      if (!start.ok) {
        setMsg({ ok: false, text: t(start.error === "limit" ? "track.photoLimit" : start.error === "too_late" ? "track.photoTooLate" : "track.photoError") });
        return;
      }
      const { error } = await createClient().storage.from("handover-photos").uploadToSignedUrl(start.path, start.uploadToken, prepared, { contentType: mime });
      if (error) throw error;
      const done = await finishRecipientPhoto(token, start.path);
      setMsg({ ok: done.ok, text: t(done.ok ? "track.photoAdded" : done.error === "limit" ? "track.photoLimit" : "track.photoError") });
      if (done.ok) router.refresh();
    } catch {
      setMsg({ ok: false, text: t("track.photoError") });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="mt-6 rounded-card border border-line bg-surface p-5">
      <h2 className="text-lg font-extrabold">{t("track.photoTitle")}</h2>
      <p className="mt-1 text-ink-muted">{t("track.photoBody")}</p>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="sr-only" id="recipient-photo" onChange={(e) => onFile(e.target.files?.[0])} disabled={busy} />
      <label htmlFor="recipient-photo" className={`btn-primary mt-4 w-full cursor-pointer sm:w-auto sm:px-8 ${busy ? "pointer-events-none opacity-70" : ""}`}>
        <BusyText busy={busy} busyText={t("track.photoUploading")}><Camera aria-hidden className="h-5 w-5" strokeWidth={2} /> {t("track.photoButton")}</BusyText>
      </label>
      <p className="mt-2 text-sm text-ink-muted">{t("track.photoCount", { n: String(count) })}</p>
      {msg && <p role="status" className={`mt-2 font-semibold ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}

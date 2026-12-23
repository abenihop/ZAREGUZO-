"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Camera, FileUp } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { submitKycDocument } from "@/lib/kyc/actions";
import { expiryRequired, KYC_MAX_BYTES, KYC_MIME } from "@/lib/kyc/types";
import { useT } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "@/components/auth/AuthShell";
import { errorMessage, FieldError, invalidProps, type FieldErrors } from "@/components/post/shared";
import { todayIso } from "@/lib/format";
import { fileMime, prepareImage } from "@/lib/images/prepare";
import type { KycDocumentType } from "@/types/database";

export function KycForm({ userId, types }: { userId: string; types: KycDocumentType[] }) {
  const t = useT();
  const router = useRouter();
  const [type, setType] = useState<KycDocumentType>(types[0]);
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [status, setStatus] = useState<"idle" | "uploading" | "saving">("idle");
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const isFayda = type === "fayda";
  const needsExpiry = expiryRequired(type);

  const [preparing, setPreparing] = useState(false);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    setError(undefined);
    const pickedMime = fileMime(picked);
    if (pickedMime && !KYC_MIME.includes(pickedMime)) return setErrors({ file: [t("kycPage.errors.fileType")] });
    // Shrink big phone photos (and convert HEIC where the browser can) before upload.
    setPreparing(true);
    const { file: f, mime } = await prepareImage(picked).catch(() => ({ file: picked, mime: fileMime(picked) }));
    setPreparing(false);
    if (!KYC_MIME.includes(mime)) return setErrors({ file: [t("kycPage.errors.fileType")] });
    if (f.size > KYC_MAX_BYTES) return setErrors({ file: [t("kycPage.errors.fileSize")] });
    setErrors({});
    setFile(f);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(undefined);
    const f = new FormData(e.currentTarget);
    if (!file) return setErrors({ file: [t("kycPage.errors.fileMissing")] });

    setStatus("uploading");
    let path: string;
    try {
      const mime = fileMime(file);
      const ext = mime === "application/pdf" ? "pdf" : mime.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
      path = `${userId}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await createClient().storage.from("kyc-documents").upload(path, file, { contentType: mime, upsert: false });
      if (upErr) throw upErr;
    } catch (err) {
      setStatus("idle");
      // Show the reason too, so a screenshot tells us exactly what went wrong.
      const reason = err instanceof Error ? err.message : String(err);
      return setError(`${t("kycPage.errors.upload")}${reason ? ` (${reason})` : ""}`);
    }

    setStatus("saving");
    const r = await submitKycDocument({
      documentType: type,
      documentNumber: String(f.get("documentNumber") ?? ""),
      expiryDate: isFayda ? "" : String(f.get("expiryDate") ?? ""),
      filePath: path,
    });
    setStatus("idle");
    if (r.ok) {
      setDone(true);
      router.refresh();
    } else {
      setErrors(r.fieldErrors ?? {});
      setError(errorMessage(t, r.error));
    }
  }

  if (done) return <FormAlert tone="success">{t("kycPage.submitted")}</FormAlert>;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {error && <FormAlert tone="error">{error}</FormAlert>}

      <fieldset>
        <legend className="field-label">{t("kycPage.docType")}</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {types.map((d) => (
            <label key={d} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-card border p-3 ${type === d ? "border-brand-500 bg-info-bg" : "border-line bg-white"}`}>
              <input type="radio" name="documentType" value={d} checked={type === d} onChange={() => setType(d)} className="h-5 w-5 accent-brand-600" />
              <span>
                <span className="block font-semibold">{t(`kycPage.types.${d}`)}</span>
                <span className="block text-sm text-ink-muted">{t(`kycPage.typeHints.${d}`)}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="documentNumber" className="field-label">
          {isFayda ? t("kycPage.faydaNumber") : t("kycPage.docNumber")}
        </label>
        <input
          id="documentNumber"
          name="documentNumber"
          className="field-input"
          autoComplete="off"
          inputMode={isFayda ? "numeric" : "text"}
          maxLength={isFayda ? 14 : 40}
          placeholder={isFayda ? "123456789012" : undefined}
          {...invalidProps(errors, "documentNumber")}
        />
        {isFayda && <span className="field-hint">{t("kycPage.faydaHint")}</span>}
        <FieldError errors={errors} name="documentNumber" />
      </div>

      {!isFayda && (
        <div>
          <label htmlFor="expiryDate" className="field-label">
            {t("kycPage.expiry")} {!needsExpiry && <span className="font-normal text-ink-muted">({t("kycPage.optional")})</span>}
          </label>
          <input id="expiryDate" name="expiryDate" type="date" min={todayIso()} className="field-input" {...invalidProps(errors, "expiryDate")} />
          <FieldError errors={errors} name="expiryDate" />
        </div>
      )}

      <div>
        <span className="field-label">{t("kycPage.file")}</span>
        <p className="field-hint">{t("kycPage.fileHint")}</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={() => cameraInput.current?.click()} className="btn-secondary w-full">
            <Camera aria-hidden className="h-5 w-5" /> {t("kycPage.takePhoto")}
          </button>
          <button type="button" onClick={() => fileInput.current?.click()} className="btn-secondary w-full">
            <FileUp aria-hidden className="h-5 w-5" /> {t("kycPage.chooseFile")}
          </button>
        </div>
        <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={pick} aria-label={t("kycPage.takePhoto")} />
        <input ref={fileInput} type="file" accept={KYC_MIME.join(",")} className="sr-only" tabIndex={-1} onChange={pick} aria-label={t("kycPage.chooseFile")} />
        {preparing && <p className="mt-2 text-sm text-ink-muted">{t("kycPage.preparing")}</p>}
        {file && !preparing && <p className="mt-2 break-all text-sm font-semibold">✓ {file.name}</p>}
        <FieldError errors={errors} name="file" />
      </div>

      <p className="rounded-card bg-surface p-3 text-sm text-ink-muted">🛡️ {t("kycPage.privacy")}</p>

      <button type="submit" disabled={status !== "idle" || preparing} className="btn-primary w-full sm:w-auto">
        {status === "uploading" ? t("kycPage.uploading") : status === "saving" ? t("home.quickPost.submitting") : t("kycPage.submit")}
      </button>
    </form>
  );
}

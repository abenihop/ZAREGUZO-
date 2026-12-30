"use client";

import { BusyText } from "@/components/ui/BusyText";
import { toast } from "@/lib/toast";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Camera, Check, CheckCircle2, FileText, FileUp, ImageUp, RotateCcw } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import { createClient } from "@/lib/supabase/client";
import { submitKycDocument } from "@/lib/kyc/actions";
import { expiryRequired, KYC_MAX_BYTES, KYC_MIME, SELFIE_MIME } from "@/lib/kyc/types";
import { ZoomImage } from "./ZoomImage";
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
  const [fileUrl, setFileUrl] = useState<string>();
  const [selfie, setSelfie] = useState<File | null>(null);
  const [selfieUrl, setSelfieUrl] = useState<string>();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [status, setStatus] = useState<"idle" | "uploading" | "saving">("idle");
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const selfieCamera = useRef<HTMLInputElement>(null);
  const selfieGallery = useRef<HTMLInputElement>(null);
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
    setFileUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return mime.startsWith("image/") ? URL.createObjectURL(f) : undefined;
    });
  }

  async function pickSelfie(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    setError(undefined);
    const pickedMime = fileMime(picked);
    if (pickedMime && !SELFIE_MIME.includes(pickedMime)) return setErrors({ selfie: [t("kycPage.errors.fileType")] });
    setPreparing(true);
    const { file: f, mime } = await prepareImage(picked, 1600, 0.85).catch(() => ({ file: picked, mime: fileMime(picked) }));
    setPreparing(false);
    if (!SELFIE_MIME.includes(mime)) return setErrors({ selfie: [t("kycPage.errors.fileType")] });
    if (f.size > KYC_MAX_BYTES) return setErrors({ selfie: [t("kycPage.errors.fileSize")] });
    setErrors({});
    setSelfie(f);
    setSelfieUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(f);
    });
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(undefined);
    const f = new FormData(e.currentTarget);
    if (!file || !selfie) return setError(t("kyc.selfie.missing_error"));

    setStatus("uploading");
    let path: string;
    let selfiePath: string;
    try {
      const supabase = createClient();
      const mime = fileMime(file);
      const ext = mime === "application/pdf" ? "pdf" : mime.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
      path = `${userId}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("kyc-documents").upload(path, file, { contentType: mime, upsert: false });
      if (upErr) throw upErr;
      const sMime = fileMime(selfie) || "image/jpeg";
      selfiePath = `${userId}/${crypto.randomUUID()}.${sMime.split("/")[1]?.replace("jpeg", "jpg") || "jpg"}`;
      const { error: sErr } = await supabase.storage.from("kyc-selfies").upload(selfiePath, selfie, { contentType: sMime, upsert: false });
      if (sErr) throw sErr;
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
      selfiePath,
    });
    setStatus("idle");
    if (r.ok) {
      setDone(true);
      toast("toast.kycSubmitted");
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
        <span className="field-label">{t("kyc.idTitle")}</span>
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
        {file && !preparing && <p className="mt-2 flex items-center gap-1.5 break-all text-sm font-semibold"><CheckCircle2 aria-hidden className="h-4 w-4 shrink-0 text-success" />{file.name}</p>}
        <FieldError errors={errors} name="file" />
      </div>

      <section aria-labelledby="selfie-title" className="rounded-card border border-line bg-surface p-4 sm:p-5">
        <h3 id="selfie-title" className="h3-card flex items-center gap-3"><IconBox icon={Camera} tone="white" />{t("kyc.selfie.title")}</h3>
        <p className="mt-1 text-sm text-ink-muted">{t("kyc.selfie.subtitle")}</p>
        <ul className="mt-3 space-y-1.5 text-sm">
          {(["instruction_1", "instruction_2", "instruction_3"] as const).map((k) => (
            <li key={k} className="flex gap-2">
              <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-success" strokeWidth={2.5} />
              <span>{t(`kyc.selfie.${k}`)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={() => selfieCamera.current?.click()} className="btn-primary w-full">
            {selfie ? <RotateCcw aria-hidden className="h-5 w-5" /> : <Camera aria-hidden className="h-5 w-5" />}
            {selfie ? t("kyc.selfie.button_retake") : t("kyc.selfie.button_camera")}
          </button>
          <button type="button" onClick={() => selfieGallery.current?.click()} className="btn-secondary w-full">
            <ImageUp aria-hidden className="h-5 w-5" /> {t("kyc.selfie.button_upload")}
          </button>
        </div>
        <input ref={selfieCamera} type="file" accept="image/*" capture="user" className="sr-only" tabIndex={-1} onChange={pickSelfie} aria-label={t("kyc.selfie.button_camera")} />
        <input ref={selfieGallery} type="file" accept={SELFIE_MIME.join(",")} className="sr-only" tabIndex={-1} onChange={pickSelfie} aria-label={t("kyc.selfie.button_upload")} />
        <FieldError errors={errors} name="selfie" />
      </section>

      {(file || selfie) && (
        <div className="grid gap-4 lg:gap-6 sm:grid-cols-2">
          {fileUrl ? (
            <ZoomImage src={fileUrl} alt={t("kyc.selfie.preview_id")} label={t("kyc.selfie.preview_id")} zoomLabel={t("kyc.selfie.zoom")} closeLabel={t("kyc.selfie.close")} fit="contain" />
          ) : (
            <PreviewPlaceholder label={t("kyc.selfie.preview_id")} text={file ? t("kyc.selfie.pdf") : t("kyc.selfie.empty")} pdf={!!file} />
          )}
          {selfieUrl ? (
            <ZoomImage src={selfieUrl} alt={t("kyc.selfie.preview_selfie")} label={t("kyc.selfie.preview_selfie")} zoomLabel={t("kyc.selfie.zoom")} closeLabel={t("kyc.selfie.close")} />
          ) : (
            <PreviewPlaceholder label={t("kyc.selfie.preview_selfie")} text={t("kyc.selfie.empty")} />
          )}
        </div>
      )}

      {(!file || !selfie) && <p className="text-sm font-medium text-ink-muted">{t("kyc.selfie.missing_error")}</p>}
      <button type="submit" disabled={status !== "idle" || preparing || !file || !selfie} className="btn-primary w-full sm:w-auto">
        <BusyText busy={status === "uploading" || status === "saving"} busyText={status === "uploading" ? t("kycPage.uploading") : t("home.quickPost.submitting")}>{t("kycPage.submit")}</BusyText>
      </button>
    </form>
  );
}

function PreviewPlaceholder({ label, text, pdf }: { label: string; text: string; pdf?: boolean }) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-1.5 text-sm font-bold">{label}</figcaption>
      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-card border border-dashed border-line bg-white text-sm text-ink-muted">
        {pdf ? <FileText aria-hidden className="h-8 w-8" /> : null}
        {text}
      </div>
    </figure>
  );
}

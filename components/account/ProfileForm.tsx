"use client";

import { BusyText } from "@/components/ui/BusyText";
import { Camera, Info, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { FormAlert } from "@/components/auth/AuthShell";
import { COUNTRIES } from "@/lib/countries";
import { prepareImage } from "@/lib/images/prepare";
import { createClient } from "@/lib/supabase/client";
import { updateProfile } from "@/lib/account/profile-actions";
import { toast, toastError } from "@/lib/toast";

type Props = {
  userId: string;
  email: string;
  kycApproved: boolean;
  initial: { fullName: string; phone: string; country: string; language: "en" | "am"; avatarUrl: string };
};

export function ProfileForm({ userId, email, kycApproved, initial }: Props) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [photo, setPhoto] = useState<{ file: File; preview: string } | null>(null);
  const [error, setError] = useState<string>();
  const [field, setField] = useState<string>();
  const [busy, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const shown = photo?.preview ?? form.avatarUrl;
  const nameChanged = form.fullName.trim() !== initial.fullName.trim();

  async function pickPhoto(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    // Phone photos are shrunk before upload: a profile photo never needs to be big.
    const { file } = await prepareImage(f, 600, 0.85);
    if (photo) URL.revokeObjectURL(photo.preview);
    setPhoto({ file, preview: URL.createObjectURL(file) });
    if (fileInput.current) fileInput.current.value = "";
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    setField(undefined);
    start(async () => {
      let avatarUrl = form.avatarUrl;
      if (photo) {
        const supabase = createClient();
        const ext = photo.file.type === "image/png" ? "png" : photo.file.type === "image/webp" ? "webp" : "jpg";
        const path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const up = await supabase.storage.from("avatars").upload(path, photo.file, { contentType: photo.file.type || "image/jpeg", upsert: false });
        if (up.error) {
          setError(t("profile.errors.photo"));
          toastError();
          return;
        }
        avatarUrl = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      }
      const r = await updateProfile({ fullName: form.fullName, phone: form.phone, country: form.country, language: form.language, avatarUrl });
      if (!r.ok) {
        setField(r.field);
        setError(t(r.error === "phone_taken" ? "profile.errors.phoneTaken" : r.error === "photo" ? "profile.errors.photo" : r.error === "invalid" ? "profile.errors.invalid" : "auth.errors.generic"));
        toastError();
        return;
      }
      setForm((f) => ({ ...f, avatarUrl }));
      setPhoto(null);
      toast("profile.updatedToast");
      // A new language applies across the site at once (the cookie was set on save).
      if (form.language !== locale) document.documentElement.lang = form.language;
      router.refresh();
    });
  }

  const invalid = (name: string) => (field === name ? { "aria-invalid": true as const } : {});

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      {error && <FormAlert tone="error">{error}</FormAlert>}

      <div className="flex flex-col items-center gap-3 sm:flex-row sm:gap-5">
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border border-line bg-brand-50" data-testid="avatar-preview">
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview or the member's own photo
            <img src={shown} alt={t("profile.photo")} className="h-full w-full object-cover" />
          ) : (
            <UserRound aria-hidden className="absolute inset-0 m-auto h-12 w-12 text-brand-600" strokeWidth={1.5} />
          )}
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto">
          <p className="text-center font-semibold sm:text-left">{t("profile.photo")}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="btn-secondary w-full cursor-pointer gap-2 sm:w-auto">
              <Camera aria-hidden className="h-4 w-4" /> {t("profile.uploadPhoto")}
              <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="sr-only" onChange={(e) => pickPhoto(e.target.files)} data-testid="avatar-input" />
            </label>
            {shown && (
              <button
                type="button"
                onClick={() => {
                  if (photo) URL.revokeObjectURL(photo.preview);
                  setPhoto(null);
                  setForm((f) => ({ ...f, avatarUrl: "" }));
                }}
                className="inline-flex min-h-11 items-center justify-center px-3 font-semibold text-danger hover:underline"
              >
                {t("profile.removePhoto")}
              </button>
            )}
          </div>
          <p className="text-center text-sm text-ink-muted sm:text-left">{t("profile.photoHint")}</p>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="fullName" className="field-label">{t("profile.fullName")}</label>
          <input id="fullName" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required minLength={2} maxLength={100} autoComplete="name" className="field-input" {...invalid("fullName")} />
          {kycApproved && nameChanged && (
            <p className="mt-2 flex items-start gap-2 rounded-lg bg-warning-bg px-3 py-2 text-sm text-warning" data-testid="name-kyc-notice">
              <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0" /> {t("profile.nameKycNotice")}
            </p>
          )}
        </div>
        <div className="sm:col-span-2">
          <span className="field-label">{t("profile.email")}</span>
          <p className="flex min-h-11 items-center break-all rounded-lg border border-line bg-surface px-3 text-ink">{email}</p>
          <span className="field-hint">
            {t("profile.emailHint")}{" "}
            <Link href="/dashboard/support#new-request" className="font-semibold text-brand-600 underline">{t("profile.emailLink")}</Link>
          </span>
        </div>
        <div>
          <label htmlFor="phone" className="field-label">{t("profile.phone")}</label>
          <input id="phone" type="tel" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+44 7700 000000" maxLength={30} autoComplete="tel" aria-describedby="phone-hint" className="field-input" {...invalid("phone")} />
          <span id="phone-hint" className="field-hint">{t("profile.phoneHelper")}</span>
        </div>
        <div>
          <label htmlFor="country" className="field-label">{t("profile.country")}</label>
          <select id="country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="field-input">
            <option value="">—</option>
            {COUNTRIES.map(([en, am]) => (
              <option key={en} value={en}>{locale === "am" ? am : en}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="language" className="field-label">{t("profile.language")}</label>
          <select id="language" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value as "en" | "am" })} className="field-input">
            <option value="en">English</option>
            <option value="am">አማርኛ</option>
          </select>
        </div>
      </div>

      <button type="submit" disabled={busy || form.fullName.trim().length < 2} className="btn-primary w-full sm:w-auto sm:px-10">
        <BusyText busy={busy} busyText={t("home.quickPost.submitting")}>{t("profile.save")}</BusyText>
      </button>
    </form>
  );
}

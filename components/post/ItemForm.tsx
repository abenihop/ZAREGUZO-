"use client";

import { BusyText } from "@/components/ui/BusyText";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { toast } from "@/lib/toast";
import { setItemRecipient } from "@/lib/marketplace/recipient-actions";
import { PriceEstimate, RecentRouteChips, rememberRoute } from "./SmartPost";
import { ImagePlus, Star, X } from "lucide-react";
import { createItem, updateItem } from "@/lib/marketplace/actions";
import type { ItemRow } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/components/i18n/LanguageProvider";
import { CITIES, citySuggestion } from "@/lib/site";
import { FormAlert } from "@/components/auth/AuthShell";
import { errorMessage, FieldError, invalidProps, type FieldErrors } from "./shared";
import { fileMime, prepareImage } from "@/lib/images/prepare";

export const MAX_PHOTOS = 10;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 8 * 1024 * 1024;

type Props = {
  userId: string;
  defaults: { to?: string; date?: string; kg?: string; from?: string; heavy?: boolean };
  /** When booking from a journey, return there after posting. */
  tripId?: string;
  /** Editing an existing open item. */
  existing?: Pick<ItemRow, "id" | "description" | "weight_kg" | "departure_city" | "destination_city" | "preferred_date" | "declared_value" | "photo_urls" | "sender_note">;
  /** "Send again": a fresh, fully editable draft copied from an earlier booking. */
  prefill?: Pick<ItemRow, "description" | "weight_kg" | "departure_city" | "destination_city" | "declared_value" | "photo_urls" | "sender_note">;
  /** "Send again": who collects it, plus the sender's saved recipients to pick from. */
  recipient?: { name: string; phone: string; email: string } | null;
  savedRecipients?: { id: string; full_name: string; phone: string; email: string | null }[];
};

type PhotoEntry = { file?: File; url?: string; preview: string };

export function ItemForm({ userId, defaults, tripId, existing, prefill, recipient, savedRecipients }: Props) {
  const t = useT();
  const router = useRouter();
  const src = existing ?? prefill;
  const again = Boolean(prefill);
  const [photos, setPhotos] = useState<PhotoEntry[]>(() => (src?.photo_urls ?? []).slice(0, MAX_PHOTOS).map((url) => ({ url, preview: url })));
  const [rcpt, setRcpt] = useState(recipient ?? { name: "", phone: "", email: "" });
  // Mirrors for the live price line.
  const [estFrom, setEstFrom] = useState(src?.departure_city ?? defaults.from ?? "");
  const [estTo, setEstTo] = useState(src?.destination_city ?? (defaults.to || "Addis Ababa"));
  const [estKg, setEstKg] = useState(src ? String(src.weight_kg) : defaults.heavy ? "" : (defaults.kg ?? ""));
  const [saveRcpt, setSaveRcpt] = useState(true);
  const rcptSaved = (savedRecipients ?? []).some((s) => s.full_name.trim().toLowerCase() === rcpt.name.trim().toLowerCase() && s.phone.trim() === rcpt.phone.trim());
  // Tell the sender once that the details were copied and are all theirs to change.
  useEffect(() => {
    if (again) toast("sendAgain.copied", "info");
  }, [again]);
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<"idle" | "uploading" | "saving">("idle");
  const [, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const today = new Date().toISOString().slice(0, 10);
  const busy = status !== "idle";

  async function addPhotos(files: FileList | null) {
    if (!files) return;
    const picked = [...files];
    if (fileInput.current) fileInput.current.value = "";
    // Shrink big phone photos to JPEG (and accept photos the phone labels without a type).
    const prepared = await Promise.all(
      picked.map((f) => prepareImage(f, 1600, 0.82).catch(() => ({ file: f, mime: fileMime(f) }))),
    );
    const ok = prepared.filter((p) => PHOTO_TYPES.includes(p.mime) && p.file.size <= MAX_BYTES).map((p) => p.file);
    const room = MAX_PHOTOS - photos.length;
    if (ok.length < picked.length) setError(t("post.errors.photoUpload"));
    else if (ok.length > room) setError(t("post.item.photosTooMany", { max: MAX_PHOTOS }));
    else setError(undefined);
    setFieldErrors((fe) => ({ ...fe, photoUrls: undefined }) as FieldErrors);
    setPhotos((p) => [...p, ...ok.slice(0, room).map((file) => ({ file, preview: URL.createObjectURL(file) }))]);
  }

  async function uploadPhotos(): Promise<string[] | null> {
    if (photos.length === 0) return [];
    try {
      const supabase = createClient();
      const urls: string[] = new Array(photos.length);
      const uploadOne = async (i: number) => {
        const { file, url } = photos[i];
        if (!file) {
          urls[i] = url!; // already uploaded
          return;
        }
        const mime = fileMime(file);
        const ext = mime.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
        const path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("item-photos").upload(path, file, { contentType: mime, upsert: false });
        if (error) throw error;
        urls[i] = supabase.storage.from("item-photos").getPublicUrl(path).data.publicUrl;
      };
      // Three at a time: quick on good connections, gentle on weak phone signal. Order (cover first) is kept.
      for (let i = 0; i < photos.length; i += 3) {
        await Promise.all(photos.slice(i, i + 3).map((_, j) => uploadOne(i + j)));
      }
      return urls;
    } catch {
      return null; // network failure or storage not configured
    }
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(undefined);
    setFieldErrors({});
    if (photos.length === 0) {
      setFieldErrors({ photoUrls: [t("post.item.photosRequired")] } as FieldErrors);
      document.getElementById("item-photos")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    startTransition(async () => {
      setStatus("uploading");
      const photoUrls = await uploadPhotos();
      if (!photoUrls) {
        setStatus("idle");
        setError(t("post.errors.photoUpload"));
        return;
      }
      setStatus("saving");
      const payload = {
        description: String(f.get("description") ?? ""),
        weightKg: String(f.get("weightKg") ?? ""),
        departureCity: String(f.get("departureCity") ?? ""),
        destinationCity: String(f.get("destinationCity") ?? ""),
        preferredDate: String(f.get("preferredDate") ?? ""),
        declaredValue: String(f.get("declaredValue") ?? ""),
        photoUrls,
        senderNote: String(f.get("senderNote") ?? ""),
        prohibitedItemsAck: f.get("prohibitedItemsAck") === "on",
      } as Parameters<typeof createItem>[0];
      const r = existing ? await updateItem(existing.id, payload) : await createItem(payload);
      if (!r.ok) {
        setStatus("idle");
        setError(errorMessage(t, r.error));
        setFieldErrors(r.fieldErrors ?? {});
        return;
      }
      if (existing) {
        router.push("/dashboard?updated=item");
        return;
      }
      rememberRoute(payload.departureCity ?? "", payload.destinationCity);
      // Optional "who collects it": copied onto the booking once it's booked.
      if (again && rcpt.name.trim() && rcpt.phone.trim()) {
        await setItemRecipient({ itemId: r.id, name: rcpt.name, phone: rcpt.phone, email: rcpt.email, save: saveRcpt && !rcptSaved }).catch(() => undefined);
      }
      const params = new URLSearchParams({ item: r.id });
      if (tripId) {
        router.push(`/live-journeys/${tripId}?${params}#book`);
      } else {
        const leaving = String(f.get("departureCity") ?? "").trim() || defaults.from;
        if (leaving) params.set("from", leaving);
        params.set("to", String(f.get("destinationCity")));
        params.set("kg", String(f.get("weightKg")));
        router.push(`/live-journeys?${params}`);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {error && <FormAlert tone="error">{error}</FormAlert>}

      <div>
        <label htmlFor="description" className="field-label">
          {t("post.item.description")}
        </label>
        <textarea
          id="description"
          name="description"
          defaultValue={src?.description}
          required
          minLength={3}
          maxLength={2000}
          rows={3}
          placeholder={t("post.item.descriptionHint")}
          className="field-input py-3"
          {...invalidProps(fieldErrors, "description")}
        />
        <FieldError errors={fieldErrors} name="description" />
      </div>

      {!existing && !again && (
        <RecentRouteChips
          onPick={(r) => {
            const f = document.getElementById("departureCity") as HTMLInputElement | null;
            const d = document.getElementById("destinationCity") as HTMLInputElement | null;
            if (f) f.value = r.from;
            if (d) d.value = r.to;
            setEstFrom(r.from);
            setEstTo(r.to);
          }}
        />
      )}
      <div className="grid gap-4 lg:gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="weightKg" className="field-label">
            {t("post.item.weight")}
          </label>
          <input
            id="weightKg"
            name="weightKg"
            type="number"
            inputMode="decimal"
            min={defaults.heavy ? "23" : "0.1"}
            max="50"
            step="0.1"
            required
            autoFocus={defaults.heavy}
            defaultValue={src ? String(src.weight_kg) : defaults.heavy ? "" : defaults.kg}
            aria-describedby={defaults.heavy ? "weight-heavy-hint" : undefined}
            onInput={(e) => setEstKg(e.currentTarget.value)}
            className="field-input"
            {...invalidProps(fieldErrors, "weightKg")}
          />
          {defaults.heavy && (
            <p id="weight-heavy-hint" className="mt-1 text-sm text-ink-muted">
              {t("post.item.heavyHint")}
            </p>
          )}
          <FieldError errors={fieldErrors} name="weightKg" />
        </div>
        <div>
          <label htmlFor="departureCity" className="field-label">
            {t("post.item.departure")}
          </label>
          <input id="departureCity" name="departureCity" list="item-cities" required placeholder={t("postForm.fromPlaceholder")} defaultValue={src?.departure_city ?? defaults.from ?? ""} onInput={(e) => setEstFrom(e.currentTarget.value)} className="field-input" {...invalidProps(fieldErrors, "departureCity")} />
          <FieldError errors={fieldErrors} name="departureCity" />
        </div>
        <div>
          <label htmlFor="destinationCity" className="field-label">
            {t("post.item.destination")}
          </label>
          <input id="destinationCity" name="destinationCity" list="item-cities" required defaultValue={src?.destination_city ?? (defaults.to || "Addis Ababa")} onInput={(e) => setEstTo(e.currentTarget.value)} className="field-input" {...invalidProps(fieldErrors, "destinationCity")} />
          <datalist id="item-cities">
            {CITIES.map((c) => (
              <option key={c.value} value={c.value}>{citySuggestion(c, t(c.label))}</option>
            ))}
          </datalist>
          <FieldError errors={fieldErrors} name="destinationCity" />
        </div>
        <div>
          <label htmlFor="preferredDate" className="field-label">
            {t("post.item.date")}
          </label>
          <input id="preferredDate" name="preferredDate" type="date" min={today} defaultValue={existing?.preferred_date ?? defaults.date} className="field-input" {...invalidProps(fieldErrors, "preferredDate")} />
          <FieldError errors={fieldErrors} name="preferredDate" />
        </div>
        <div>
          <label htmlFor="declaredValue" className="field-label">
            {t("post.item.declaredValue")}
          </label>
          <input id="declaredValue" name="declaredValue" type="number" inputMode="decimal" min="0" step="1" defaultValue={src?.declared_value ?? undefined} className="field-input" aria-describedby="declaredValue-hint" />
          <span id="declaredValue-hint" className="field-hint">
            {t("post.item.declaredValueHint")}
          </span>
        </div>
      </div>

      <PriceEstimate from={estFrom} to={estTo} kg={Number(estKg) > 0 ? Number(estKg) : null} />

      <div>
        <label htmlFor="senderNote" className="field-label">
          {t("post.item.note")}
        </label>
        <textarea id="senderNote" name="senderNote" defaultValue={src?.sender_note ?? ""} maxLength={300} rows={2} placeholder={t("post.item.notePlaceholder")} className="field-input py-3" aria-describedby="senderNote-hint" {...invalidProps(fieldErrors, "senderNote")} />
        <span id="senderNote-hint" className="field-hint">{t("post.noteHint")}</span>
        <FieldError errors={fieldErrors} name="senderNote" />
      </div>

      <div id="item-photos">
        <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
          <span className="field-label mb-0">{t("post.item.photos")}</span>
          <span className="text-sm font-semibold text-ink-muted" aria-live="polite">
            {t("post.item.photosCount", { n: photos.length, max: MAX_PHOTOS })}
          </span>
        </div>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {photos.map((p, i) => (
            <li key={p.preview} className={`relative aspect-square overflow-hidden rounded-lg border ${i === 0 ? "border-brand-500 ring-2 ring-brand-500/30" : "border-line"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a file the user picked */}
              <img src={p.preview} alt="" className="h-full w-full object-cover" />
              {i === 0 ? (
                <span className="absolute bottom-1 left-1 inline-flex items-center gap-1 rounded-full bg-brand-600 px-2 py-0.5 text-xs font-bold text-white">
                  <Star aria-hidden className="h-3 w-3" /> {t("post.item.cover")}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setPhotos((ps) => [ps[i], ...ps.filter((_, j) => j !== i)])}
                  className="absolute inset-x-1 bottom-1 min-h-8 rounded-full bg-white/90 px-2 text-xs font-semibold text-ink"
                >
                  {t("post.item.setCover")}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (p.file) URL.revokeObjectURL(p.preview);
                  setPhotos((ps) => ps.filter((_, j) => j !== i));
                }}
                aria-label={t("post.item.removePhoto", { n: i + 1 })}
                className="absolute right-0 top-0 inline-flex h-11 w-11 items-start justify-end p-1"
              >
                <span className="rounded-full bg-black/70 p-0.5 text-white">
                  <X aria-hidden className="h-4 w-4" />
                </span>
              </button>
            </li>
          ))}
          {photos.length < MAX_PHOTOS && (
            <li>
              <label className="flex aspect-square w-full min-h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line bg-surface p-1 text-center text-xs font-semibold text-ink-muted hover:border-brand-500 hover:text-brand-600">
                <ImagePlus aria-hidden className="h-6 w-6" />
                <span>{t("post.item.addPhotos")}</span>
                <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple className="sr-only" onChange={(e) => addPhotos(e.target.files)} />
              </label>
            </li>
          )}
        </ul>
        <span className="field-hint">{t(again && photos.some((p) => p.url) ? "sendAgain.photosHelper" : "post.item.photosHint")}</span>
        <FieldError errors={fieldErrors} name="photoUrls" />
      </div>

      {again && (
        <fieldset className="rounded-card border border-line bg-surface p-4" data-testid="again-recipient">
          <legend className="px-1 font-bold">{t("sendAgain.recipientTitle")}</legend>
          <p className="text-sm text-ink-muted">{t("sendAgain.recipientHint")}</p>
          {(savedRecipients ?? []).length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {savedRecipients!.map((s) => {
                const on = s.full_name === rcpt.name && s.phone === rcpt.phone;
                return (
                  <li key={s.id}>
                    <button type="button" aria-pressed={on} onClick={() => setRcpt({ name: s.full_name, phone: s.phone, email: s.email ?? "" })} className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${on ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line bg-white hover:border-brand-500"}`}>
                      {s.full_name}
                      {/* Same name twice? The last digits tell them apart. */}
                      {savedRecipients!.filter((x) => x.full_name === s.full_name).length > 1 && <span className="ml-1 font-normal text-ink-muted">··{s.phone.replace(/\D/g, "").slice(-3)}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="r-name" className="field-label">{t("recipient.name")}</label>
              <input id="r-name" value={rcpt.name} onChange={(e) => setRcpt({ ...rcpt, name: e.target.value })} maxLength={100} autoComplete="off" className="field-input" />
            </div>
            <div>
              <label htmlFor="r-phone" className="field-label">{t("recipient.phone")}</label>
              <input id="r-phone" type="tel" value={rcpt.phone} onChange={(e) => setRcpt({ ...rcpt, phone: e.target.value })} maxLength={30} autoComplete="off" className="field-input" />
            </div>
            <div>
              <label htmlFor="r-email" className="field-label">{t("recipient.email")}</label>
              <input id="r-email" type="email" value={rcpt.email} onChange={(e) => setRcpt({ ...rcpt, email: e.target.value })} maxLength={200} autoComplete="off" className="field-input" />
            </div>
          </div>
          {rcpt.name.trim() && rcpt.phone.trim() && !rcptSaved && (
            <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3">
              <input type="checkbox" checked={saveRcpt} onChange={(e) => setSaveRcpt(e.target.checked)} className="h-5 w-5 accent-brand-600" />
              <span className="text-sm font-semibold">{t("sendAgain.saveRecipient")}</span>
            </label>
          )}
        </fieldset>
      )}

      <div>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-line bg-surface p-3">
          <input type="checkbox" name="prohibitedItemsAck" required defaultChecked={Boolean(existing)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
          <span className="text-sm">{t("post.item.ack")}</span>
        </label>
        <Link href="/trust-safety#prohibited-items" target="_blank" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600 underline">
          {t("post.item.ackLink")} →
        </Link>
        <FieldError errors={fieldErrors} name="prohibitedItemsAck" />
      </div>

      <button type="submit" disabled={busy} className="btn-primary w-full text-base sm:w-auto sm:px-10">
        <BusyText busy={status === "uploading" || status === "saving"} busyText={status === "uploading" ? t("post.item.uploading") : t("home.quickPost.submitting")}>{t(existing ? "editPost.save" : "post.item.submit")}</BusyText>
      </button>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { ImagePlus, X } from "lucide-react";
import { createItem } from "@/lib/marketplace/actions";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/components/i18n/LanguageProvider";
import { CITIES, citySuggestion } from "@/lib/site";
import { FormAlert } from "@/components/auth/AuthShell";
import { errorMessage, FieldError, invalidProps, type FieldErrors } from "./shared";
import { fileMime, prepareImage } from "@/lib/images/prepare";

const MAX_PHOTOS = 4;
const MAX_BYTES = 8 * 1024 * 1024;

type Props = {
  userId: string;
  defaults: { to?: string; date?: string; kg?: string; from?: string; heavy?: boolean };
  /** When booking from a journey, return there after posting. */
  tripId?: string;
};

export function ItemForm({ userId, defaults, tripId }: Props) {
  const t = useT();
  const router = useRouter();
  const [photos, setPhotos] = useState<{ file: File; preview: string }[]>([]);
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
    const ok = prepared.filter((p) => p.mime.startsWith("image/") && p.file.size <= MAX_BYTES).map((p) => p.file);
    if (ok.length < picked.length) setError(t("post.errors.photoUpload"));
    const room = MAX_PHOTOS - photos.length;
    setPhotos((p) => [...p, ...ok.slice(0, room).map((file) => ({ file, preview: URL.createObjectURL(file) }))]);
  }

  async function uploadPhotos(): Promise<string[] | null> {
    if (photos.length === 0) return [];
    try {
      const supabase = createClient();
      const urls: string[] = [];
      for (const { file } of photos) {
        const mime = fileMime(file);
        const ext = mime.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
        const path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("item-photos").upload(path, file, { contentType: mime, upsert: false });
        if (error) return null;
        urls.push(supabase.storage.from("item-photos").getPublicUrl(path).data.publicUrl);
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
    startTransition(async () => {
      setStatus("uploading");
      const photoUrls = await uploadPhotos();
      if (!photoUrls) {
        setStatus("idle");
        setError(t("post.errors.photoUpload"));
        return;
      }
      setStatus("saving");
      const r = await createItem({
        description: String(f.get("description") ?? ""),
        weightKg: String(f.get("weightKg") ?? ""),
        destinationCity: String(f.get("destinationCity") ?? ""),
        preferredDate: String(f.get("preferredDate") ?? ""),
        declaredValue: String(f.get("declaredValue") ?? ""),
        photoUrls,
        prohibitedItemsAck: f.get("prohibitedItemsAck") === "on",
      } as Parameters<typeof createItem>[0]);
      if (!r.ok) {
        setStatus("idle");
        setError(errorMessage(t, r.error));
        setFieldErrors(r.fieldErrors ?? {});
        return;
      }
      const params = new URLSearchParams({ item: r.id });
      if (tripId) {
        router.push(`/live-journeys/${tripId}?${params}#book`);
      } else {
        if (defaults.from) params.set("from", defaults.from);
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

      <div className="grid gap-4 sm:grid-cols-2">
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
            defaultValue={defaults.heavy ? "" : defaults.kg}
            aria-describedby={defaults.heavy ? "weight-heavy-hint" : undefined}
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
          <label htmlFor="destinationCity" className="field-label">
            {t("post.item.destination")}
          </label>
          <input id="destinationCity" name="destinationCity" list="item-cities" required defaultValue={defaults.to || "Addis Ababa"} className="field-input" {...invalidProps(fieldErrors, "destinationCity")} />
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
          <input id="preferredDate" name="preferredDate" type="date" min={today} defaultValue={defaults.date} className="field-input" {...invalidProps(fieldErrors, "preferredDate")} />
          <FieldError errors={fieldErrors} name="preferredDate" />
        </div>
        <div>
          <label htmlFor="declaredValue" className="field-label">
            {t("post.item.declaredValue")}
          </label>
          <input id="declaredValue" name="declaredValue" type="number" inputMode="decimal" min="0" step="1" className="field-input" aria-describedby="declaredValue-hint" />
          <span id="declaredValue-hint" className="field-hint">
            {t("post.item.declaredValueHint")}
          </span>
        </div>
      </div>

      <div>
        <span className="field-label">{t("post.item.photos")}</span>
        <ul className="flex flex-wrap gap-3">
          {photos.map((p, i) => (
            <li key={p.preview} className="relative h-20 w-20 overflow-hidden rounded-lg border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a file the user picked */}
              <img src={p.preview} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(p.preview);
                  setPhotos((ps) => ps.filter((_, j) => j !== i));
                }}
                aria-label={`Remove ${p.file.name}`}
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
              <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line bg-surface text-ink-muted hover:border-brand-500 hover:text-brand-600">
                <ImagePlus aria-hidden className="h-6 w-6" />
                <span className="sr-only">{t("post.item.photos")}</span>
                <input ref={fileInput} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => addPhotos(e.target.files)} />
              </label>
            </li>
          )}
        </ul>
        <span className="field-hint">{t("post.item.photosHint")}</span>
      </div>

      <div>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-line bg-surface p-3">
          <input type="checkbox" name="prohibitedItemsAck" required className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
          <span className="text-sm">{t("post.item.ack")}</span>
        </label>
        <Link href="/trust-safety#prohibited-items" target="_blank" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600 underline">
          {t("post.item.ackLink")} →
        </Link>
        <FieldError errors={fieldErrors} name="prohibitedItemsAck" />
      </div>

      <button type="submit" disabled={busy} className="btn-primary w-full text-base sm:w-auto sm:px-10">
        {status === "uploading" ? t("post.item.uploading") : status === "saving" ? t("home.quickPost.submitting") : t("post.item.submit")}
      </button>
    </form>
  );
}

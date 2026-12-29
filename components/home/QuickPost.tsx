"use client";

import { BusyText } from "@/components/ui/BusyText";
import { ArrowLeftRight, Building2, Package, Plane } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { useT } from "@/components/i18n/LanguageProvider";
import { CITIES, citySuggestion } from "@/lib/site";
import { PriceEstimate, RecentRouteChips, rememberRoute } from "@/components/post/SmartPost";

type Mode = "send" | "travel";

/** Package sizes and the weight (kg) each one stands for. */
const SIZES = [
  { value: "documents", kg: 0.5, label: "postForm.sizes.documents" },
  { value: "small", kg: 2, label: "postForm.sizes.small" },
  { value: "medium", kg: 7, label: "postForm.sizes.medium" },
  { value: "large", kg: 15, label: "postForm.sizes.large" },
  { value: "xl", kg: 23, label: "postForm.sizes.xl" },
] as const;

const inputClass =
  "block min-h-12 w-full rounded-lg border border-line bg-white px-3 text-base text-ink placeholder:text-ink-muted/70 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

export function QuickPost({ initialMode = "send" }: { initialMode?: Mode }) {
  const t = useT();
  const router = useRouter();
  const id = useId();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [pending, startTransition] = useTransition();
  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);
  // Mirrors of what's typed, for the live price line (inputs stay uncontrolled).
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("Addis Ababa");
  const [size, setSize] = useState<(typeof SIZES)[number]["value"]>("small");
  const [exactKg, setExactKg] = useState("");
  const sizeKg = SIZES.find((s) => s.value === size)!.kg;
  const kgForEstimate = size === "xl" && Number(exactKg) > 0 ? Number(exactKg) : sizeKg;

  function pick(r: { from: string; to: string }) {
    if (fromRef.current) fromRef.current.value = r.from;
    if (toRef.current) toRef.current.value = r.to;
    setFrom(r.from);
    setTo(r.to);
  }
  // Swap From and To, e.g. to send from Addis Ababa instead of to it.
  function swap() {
    const f = fromRef.current;
    const to = toRef.current;
    if (!f || !to) return;
    [f.value, to.value] = [to.value, f.value];
    setFrom(f.value);
    setTo(to.value);
    f.focus();
  }
  const today = new Date().toISOString().slice(0, 10);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const size = SIZES.find((s) => s.value === form.get("size")) ?? SIZES[1];
    const params = new URLSearchParams();
    const from = String(form.get("from") ?? "").trim();
    const to = String(form.get("to") ?? "").trim();
    const date = String(form.get("date") ?? "");
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (date) params.set("date", date);
    // "23KG and above": an exact weight typed here goes straight through; otherwise the item form asks for it.
    const exact = Number(form.get("exactKg"));
    if (size.value === "xl" && exact >= 23) params.set("kg", String(exact));
    else if (size.value === "xl" && mode === "send") params.set("size", "xl");
    else params.set("kg", String(size.kg));
    rememberRoute(from, to);

    // Both go to the real post forms; signed-out visitors are sent to log in first.
    startTransition(() => {
      router.push(mode === "send" ? `/post/item?${params}` : `/post/trip?${params}`);
    });
  }

  return (
    <section id="post" className="container-page scroll-mt-20 py-12 lg:py-16" aria-labelledby={`${id}-title`}>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="card p-5 hover:shadow-none sm:p-8">
          <h2 id={`${id}-title`} className="text-2xl font-extrabold sm:text-3xl">
            {t("postForm.title")}
          </h2>

          <div role="group" aria-label={t("home.quickPost.modeLabel")} className="mt-5 grid grid-cols-2 gap-1 rounded-full border border-line bg-white p-1 sm:inline-grid">
            {(["send", "travel"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  // Keep the mobile bar highlight in step (no reload, form keeps what was typed).
                  if (window.location.pathname === "/") window.history.replaceState(null, "", `/?tab=${m === "travel" ? "travel" : "send"}${window.location.hash}`);
                }}
                aria-pressed={mode === m}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-bold transition-colors sm:px-6 ${
                  mode === m ? "bg-brand-600 text-white" : "text-ink hover:bg-surface"
                }`}
              >
                {m === "send" ? <Package aria-hidden className="h-4 w-4" strokeWidth={2} /> : <Plane aria-hidden className="h-4 w-4" strokeWidth={2} />}
                {m === "send" ? t("postForm.sendItem") : t("postForm.travelling")}
              </button>
            ))}
          </div>

          <RecentRouteChips onPick={pick} className="mt-5" />
          <form onSubmit={onSubmit} className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div>
              <label htmlFor={`${id}-from`} className="mb-1.5 block text-sm font-semibold">
                {t("postForm.from")}
              </label>
              <input ref={fromRef} id={`${id}-from`} name="from" list={`${id}-cities`} placeholder={t("postForm.fromPlaceholder")} autoComplete="off" required onInput={(e) => setFrom(e.currentTarget.value)} className={inputClass} />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor={`${id}-to`} className="block text-sm font-semibold">
                  {t("postForm.to")}
                </label>
                <button
                  type="button"
                  onClick={swap}
                  className="-my-3 inline-flex min-h-11 items-center gap-1 px-1 text-sm font-semibold text-brand-600 hover:underline"
                  data-testid="swap-cities"
                >
                  <ArrowLeftRight aria-hidden className="h-4 w-4" /> {t("postForm.swap")}
                </button>
              </div>
              <input ref={toRef} id={`${id}-to`} name="to" list={`${id}-cities`} defaultValue="Addis Ababa" autoComplete="off" required onInput={(e) => setTo(e.currentTarget.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor={`${id}-date`} className="mb-1.5 block text-sm font-semibold">
                {t("postForm.date")}
              </label>
              <input id={`${id}-date`} name="date" type="date" min={today} className={inputClass} />
            </div>
            <div>
              <label htmlFor={`${id}-size`} className="mb-1.5 block text-sm font-semibold">
                {t("postForm.packageSize")}
              </label>
              <select id={`${id}-size`} name="size" value={size} onChange={(e) => setSize(e.target.value as typeof size)} aria-describedby={`${id}-size-hint`} className={inputClass}>
                {SIZES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {t(s.label)}
                  </option>
                ))}
              </select>
              <p id={`${id}-size-hint`} className="mt-1 text-sm text-ink-muted" data-testid="weight-suggestion">
                {t("post.weightSuggestion", { kg: String(sizeKg) })}
              </p>
            </div>

            {size === "xl" && (
              <div className="md:col-span-2 xl:col-span-1">
                <label htmlFor={`${id}-exact`} className="mb-1.5 block text-sm font-semibold">
                  {t("post.exactWeight")}
                </label>
                <input id={`${id}-exact`} name="exactKg" type="number" inputMode="decimal" min="23" max="50" step="0.5" value={exactKg} onChange={(e) => setExactKg(e.target.value)} placeholder="23" className={inputClass} />
              </div>
            )}

            <datalist id={`${id}-cities`}>
              {CITIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {citySuggestion(c, t(c.label))}
                </option>
              ))}
            </datalist>

            <div className="md:col-span-2 xl:col-span-4">
              <PriceEstimate from={from} to={to} kg={mode === "send" ? kgForEstimate : null} className="mb-3" />
              <button type="submit" disabled={pending} className="btn-primary w-full text-base sm:w-auto sm:px-10">
                <BusyText busy={pending} busyText={t("home.quickPost.submitting")}>{mode === "send" ? t("postForm.submit") : t("postForm.submitTraveller")}</BusyText>
              </button>
              <p className="mt-3 text-sm text-ink-muted">{t("postForm.note")}</p>
              <Link href="/business" className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-brand-600 hover:underline">
                {t("cta.explorePortal")}
              </Link>
            </div>
          </form>
        </div>

        <aside className="card flex flex-col justify-between gap-4 bg-tint-blue p-6 sm:p-8">
          <div>
            <IconBox icon={Building2} tone="white" />
            <h3 className="mt-4 text-xl font-extrabold">{t("home.quickPost.businessTitle")}</h3>
            <p className="mt-2 text-ink-muted">{t("home.quickPost.businessBody")}</p>
          </div>
          <Link href="/business" className="btn-secondary w-full">
            {t("cta.explorePortal")}
          </Link>
        </aside>
      </div>
    </section>
  );
}

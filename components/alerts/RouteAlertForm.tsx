"use client";

import { toast, toastError } from "@/lib/toast";
import { Bell } from "lucide-react";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createRouteAlert } from "@/lib/route-alerts/actions";
import { useT } from "@/components/i18n/LanguageProvider";
import { CITIES, citySuggestion } from "@/lib/site";
import type { MessageKey } from "@/lib/i18n/translate";

const WEIGHTS = [
  { kg: "", label: "journeys.filters.anyWeight" },
  { kg: "0.5", label: "postForm.sizes.documents" },
  { kg: "5", label: "postForm.sizes.small" },
  { kg: "10", label: "postForm.sizes.medium" },
  { kg: "23", label: "postForm.sizes.large" },
  { kg: "24", label: "postForm.sizes.xl" },
] as const;

export function RouteAlertForm({ initial, today }: { initial: { from: string; to: string; dateFrom: string; dateTo: string; kg: string }; today: string }) {
  const t = useT();
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string }>();
  const [pending, start] = useTransition();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      setMsg(undefined);
      const r = await createRouteAlert({ from: v.from, to: v.to, dateFrom: v.dateFrom, dateTo: v.dateTo, minKg: v.kg || 0 });
      if (r.ok) {
        setMsg({ tone: "ok", text: t("alerts.saved") });
        toast("toast.saved");
        setV({ ...initial, from: "", dateFrom: "", dateTo: "", kg: "" });
        router.refresh();
      } else {
        setMsg({ tone: "error", text: t(`alerts.errors.${r.error}` as MessageKey) || t("alerts.errors.generic") });
        toastError();
      }
    });
  };

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-card border border-line bg-white p-4 sm:grid-cols-2">
      <div>
        <label htmlFor="a-from" className="field-label">{t("journeys.filters.from")}</label>
        <input id="a-from" required minLength={2} maxLength={80} list="a-cities" value={v.from} onChange={set("from")} placeholder={t("postForm.fromPlaceholder")} className="field-input" />
      </div>
      <div>
        <label htmlFor="a-to" className="field-label">{t("journeys.filters.to")}</label>
        <input id="a-to" required minLength={2} maxLength={80} list="a-cities" value={v.to} onChange={set("to")} className="field-input" />
      </div>
      <datalist id="a-cities">
        {CITIES.map((c) => (
          <option key={c.value} value={c.value}>{citySuggestion(c, t(c.label))}</option>
        ))}
      </datalist>
      <div>
        <label htmlFor="a-df" className="field-label">{t("alerts.dateFrom")}</label>
        <input id="a-df" type="date" min={today} value={v.dateFrom} onChange={set("dateFrom")} className="field-input" />
      </div>
      <div>
        <label htmlFor="a-dt" className="field-label">{t("alerts.dateTo")}</label>
        <input id="a-dt" type="date" min={v.dateFrom || today} value={v.dateTo} onChange={set("dateTo")} className="field-input" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="a-kg" className="field-label">{t("journeys.filters.weight")}</label>
        <select id="a-kg" value={v.kg} onChange={set("kg")} className="field-input">
          {WEIGHTS.map((w) => (
            <option key={w.kg} value={w.kg}>{t(w.label)}</option>
          ))}
        </select>
      </div>
      <p className="text-sm text-ink-muted sm:col-span-2">{t("alerts.formHint")}</p>
      {msg && (
        <p role="status" className={`rounded-lg px-3 py-2 text-sm font-medium sm:col-span-2 ${msg.tone === "ok" ? "bg-success-bg text-success" : "bg-danger-bg text-danger"}`}>
          {msg.text}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary w-full sm:col-span-2 sm:w-auto sm:justify-self-start">
        <Bell aria-hidden className="h-4 w-4" strokeWidth={2} /> {t("alerts.create")}
      </button>
    </form>
  );
}

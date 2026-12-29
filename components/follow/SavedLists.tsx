"use client";

import { toast, toastError } from "@/lib/toast";
import { EmptyState } from "@/components/ui/EmptyState";
import { Heart, UserPlus } from "lucide-react";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useT } from "@/components/i18n/LanguageProvider";
import { deleteSavedRecipient, setFollow } from "@/lib/marketplace/follow-actions";

type Saved = { id: string; full_name: string; phone: string; email: string | null };
type Followed = { id: string; name: string };

export function SavedLists({ recipients, followed }: { recipients: Saved[]; followed: Followed[] }) {
  const t = useT();
  const [rs, setRs] = useState(recipients);
  const [fs, setFs] = useState(followed);
  const [pending, start] = useTransition();

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="card bg-white p-5 hover:shadow-none">
        <h2 className="text-xl font-bold">{t("saved.recipientsTitle")}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t("saved.recipientsHint")}</p>
        {rs.length === 0 ? (
          <EmptyState compact className="mt-4" icon={UserPlus} title={t("empty.savedRecipients.title")} body={t("empty.savedRecipients.subtitle")} cta={{ href: "/dashboard#bookings", label: t("empty.savedRecipients.cta") }} />
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {rs.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">{r.full_name}</p>
                  <p className="break-all text-sm text-ink-muted">
                    {r.phone}
                    {r.email ? ` · ${r.email}` : ""}
                  </p>
                  <Link href={`/post/item?recipient=${r.id}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600 hover:underline">
                    {t("sendAgain.sendTo", { name: r.full_name })} →
                  </Link>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => start(async () => { if ((await deleteSavedRecipient(r.id)).ok) { setRs(rs.filter((x) => x.id !== r.id)); toast("toast.saved"); } else toastError(); })}
                  className="inline-flex min-h-11 items-center font-semibold text-danger"
                  aria-label={t("saved.removeLabel", { name: r.full_name })}
                >
                  {t("saved.remove")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="card bg-white p-5 hover:shadow-none">
        <h2 className="text-xl font-bold">{t("saved.followedTitle")}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t("saved.followedHint")}</p>
        {fs.length === 0 ? (
          <EmptyState compact className="mt-4" icon={Heart} title={t("empty.favourites.title")} body={t("empty.favourites.subtitle")} cta={{ href: "/live-journeys", label: t("empty.favourites.cta") }} />
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {fs.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <Link href={`/travellers/${f.id}`} className="inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline">{f.name}</Link>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => start(async () => { if ((await setFollow(f.id, false)).ok) { setFs(fs.filter((x) => x.id !== f.id)); toast("toast.saved"); } else toastError(); })}
                  className="inline-flex min-h-11 items-center font-semibold text-danger"
                  aria-label={t("saved.unfollowLabel", { name: f.name })}
                >
                  {t("saved.unfollow")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

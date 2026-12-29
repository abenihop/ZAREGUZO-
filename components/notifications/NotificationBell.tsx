"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { createClient } from "@/lib/supabase/client";
import { markAllNotificationsRead } from "@/lib/notifications/actions";
import { NOTIFICATIONS_CHANGED, notificationText, relativeTime, type NotificationView } from "@/lib/notifications/text";
import { NotificationIcon } from "./NotificationIcon";

/** Safety net if the live connection is down; cheap (a count only). */
const POLL_MS = 60000;

/**
 * Bell with unread badge. Desktop opens a dropdown of the latest 8; phones go
 * straight to the full page (lighter, and easier to read on a small screen).
 */
export function NotificationBell() {
  const { t, locale } = useLanguage();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationView[] | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  const load = useCallback(async (withList: boolean) => {
    try {
      const r = await fetch(`/api/notifications${withList ? "?limit=8" : ""}`, { cache: "no-store" });
      if (!r.ok) return;
      const d = (await r.json()) as { unread: number; items: NotificationView[] };
      setUnread(d.unread);
      if (withList) setItems(d.items);
    } catch {
      /* offline: keep what we have */
    }
  }, []);

  // Count on load and on every page change (opening a booking may mark things read).
  useEffect(() => {
    const id = window.setTimeout(() => load(false), 0);
    return () => window.clearTimeout(id);
  }, [load, pathname]);

  // Live: any change to my notifications refreshes the badge (and the open list).
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("my-notifications")
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications" }, () => load(openRef.current))
      .subscribe();
    const id = window.setInterval(() => document.visibilityState === "visible" && load(openRef.current), POLL_MS);
    const onChanged = () => load(openRef.current);
    window.addEventListener(NOTIFICATIONS_CHANGED, onChanged);
    return () => {
      window.removeEventListener(NOTIFICATIONS_CHANGED, onChanged);
      window.clearInterval(id);
      supabase.removeChannel(channel);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const badge = unread > 0 && (
    <span data-testid="bell-badge" className="absolute right-1 top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold leading-[18px] text-white">
      {unread > 9 ? "9+" : unread}
    </span>
  );
  const label = unread > 0 ? `${t("notifications.title")} (${unread})` : t("notifications.title");
  const iconClass = "relative h-11 w-11 items-center justify-center rounded-lg text-ink hover:bg-surface hover:text-brand-600";

  return (
    <div ref={wrap} className="relative">
      {/* Phones and tablets: straight to the page. */}
      <Link href="/dashboard/notifications" aria-label={label} className={`${iconClass} inline-flex lg:hidden`} data-testid="bell-link">
        <Bell aria-hidden className="h-5 w-5" />
        {badge}
      </Link>
      {/* Desktop: dropdown. */}
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        data-testid="bell"
        onClick={() => {
          setOpen((o) => !o);
          if (!open) load(true);
        }}
        className={`${iconClass} hidden lg:inline-flex`}
      >
        <Bell aria-hidden className="h-5 w-5" />
        {badge}
      </button>
      {open && (
        <div role="dialog" aria-label={t("notifications.title")} data-testid="bell-panel" className="absolute right-0 top-12 z-50 w-[24rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-card border border-line bg-white shadow-lg">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2">
            <p className="font-bold">{t("notifications.title")}</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={async () => {
                  await markAllNotificationsRead();
                  load(true);
                }}
                className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600 hover:underline"
              >
                {t("notifications.markAllRead")}
              </button>
            )}
          </div>
          <ul className="max-h-[26rem] overflow-y-auto">
            {items === null ? (
              <li className="space-y-2 p-4" aria-hidden>
                {[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-line/60" />)}
              </li>
            ) : items.length === 0 ? (
              <li className="px-4 py-8 text-center">
                <p className="font-semibold">{t("empty.notifications.title")}</p>
                <p className="mt-1 text-sm text-ink-muted">{t("empty.notifications.subtitle")}</p>
              </li>
            ) : (
              items.map((n) => {
                const { title, body } = notificationText(t, n);
                return (
                  <li key={n.id}>
                    <a href={`/dashboard/notifications/open/${n.id}`} className={`flex gap-3 px-4 py-3 hover:bg-surface ${n.is_read ? "" : "bg-brand-50/40"}`} data-testid="bell-item">
                      <span aria-hidden className={`mt-4 h-2 w-2 shrink-0 rounded-full ${n.is_read ? "bg-transparent" : "bg-brand-600"}`} />
                      <NotificationIcon type={n.type} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-ink">{title}</span>
                        {body && <span className="line-clamp-2 block text-sm text-ink-muted">{body}</span>}
                        <span className="mt-0.5 block text-xs text-ink-muted">{relativeTime(t, n.created_at, locale)}</span>
                      </span>
                      {!n.is_read && <span className="sr-only">{t("notifications.unread")}</span>}
                    </a>
                  </li>
                );
              })
            )}
          </ul>
          <Link href="/dashboard/notifications" onClick={() => setOpen(false)} className="flex min-h-11 items-center justify-center border-t border-line text-sm font-semibold text-brand-600 hover:bg-surface">
            {t("notifications.viewAll")}
          </Link>
        </div>
      )}
    </div>
  );
}

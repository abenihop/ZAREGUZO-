import { localizedMetadata } from "@/lib/i18n/metadata";
import { Bell } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/ui/EmptyState";
import { NotificationIcon } from "@/components/notifications/NotificationIcon";
import { MarkAllRead } from "@/components/notifications/MarkAllRead";
import { notificationText, relativeTime, type NotificationView } from "@/lib/notifications/text";
import { PageTrail } from "@/components/nav/PageTrail";
import { PushSettings } from "@/components/push/PushSettings";

export const generateMetadata = localizedMetadata({ title: "Notifications", robots: { index: false } }, "meta.titles.notifications");

export default async function NotificationsPage({ searchParams }: PageProps<"/dashboard/notifications">) {
  const user = await requireUser("/dashboard/notifications");
  const { t, locale } = await getTranslations();
  const unreadOnly = (await searchParams).filter === "unread";
  const supabase = await createClient();
  let q = supabase.from("notifications").select("id, type, title, body, link, is_read, created_at, metadata").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  if (unreadOnly) q = q.eq("is_read", false);
  const [{ data }, { count }] = await Promise.all([
    q,
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_read", false),
  ]);
  const items = (data ?? []) as NotificationView[];
  const unread = count ?? 0;
  const tab = (active: boolean) =>
    `inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-bold ${active ? "bg-brand-600 text-white" : "text-ink hover:bg-surface"}`;

  return (
    <section className="container-page py-12 lg:py-16">
      <PageTrail back={"/dashboard"} crumbs={[{ label: t("crumbs.dashboard"), href: "/dashboard" }, { label: t("notifications.title") }]} />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="h1-page">{t("notifications.title")}</h1>
        {unread > 0 && <MarkAllRead />}
      </div>
      <div className="mt-6">
        <PushSettings />
      </div>
      <nav aria-label={t("notifications.title")} className="mt-8 inline-grid grid-cols-2 gap-1 rounded-full border border-line bg-white p-1">
        <Link href="/dashboard/notifications" aria-current={!unreadOnly ? "page" : undefined} className={tab(!unreadOnly)}>{t("notifications.all")}</Link>
        <Link href="/dashboard/notifications?filter=unread" aria-current={unreadOnly ? "page" : undefined} className={tab(unreadOnly)}>
          {t("notifications.unread")}{unread > 0 ? ` (${unread})` : ""}
        </Link>
      </nav>

      {items.length === 0 ? (
        <EmptyState className="mt-6" icon={Bell} title={t("empty.notifications.title")} body={t("empty.notifications.subtitle")} />
      ) : (
        <ul className="mt-6 divide-y divide-line overflow-hidden rounded-card border border-line bg-white">
          {items.map((n) => {
            const { title, body } = notificationText(t, n);
            return (
              <li key={n.id}>
                <a href={`/dashboard/notifications/open/${n.id}`} data-testid="notification-row" data-read={n.is_read} className={`flex gap-3 px-4 py-4 hover:bg-surface sm:px-5 ${n.is_read ? "" : "bg-brand-50/40"}`}>
                  <span aria-hidden className={`mt-4 h-2 w-2 shrink-0 rounded-full ${n.is_read ? "bg-transparent" : "bg-brand-600"}`} />
                  <NotificationIcon type={n.type} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-ink">{title}</span>
                    {body && <span className="line-clamp-2 block text-sm text-ink-muted">{body}</span>}
                    <span className="mt-0.5 block text-xs text-ink-muted">{relativeTime(t, n.created_at, locale)}</span>
                  </span>
                  {!n.is_read && <span className="sr-only">{t("notifications.unread")}</span>}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

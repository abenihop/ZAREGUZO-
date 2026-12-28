import { ShieldCheck } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { getTranslations } from "@/lib/i18n/server";
import { ItemForm } from "@/components/post/ItemForm";
import { StaffNotice } from "@/components/post/StaffNotice";
import { RoleSwitchCard } from "@/components/post/shared";

export const metadata: Metadata = { title: "Send an item", robots: { index: false } };

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v.slice(0, 80) : undefined);

export default async function PostItemPage({ searchParams }: PageProps<"/post/item">) {
  const sp = await searchParams;
  const user = await requireUser(`/post/item?${new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string"))}`);
  const isStaff = !["sender", "traveler"].includes(user.profile.role);
  const { t } = await getTranslations();
  const tripId = str(sp.trip);

  return (
    <section className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-extrabold sm:text-4xl">{t("post.item.title")}</h1>
        <p className="mt-2 text-ink-muted">{t("post.item.subtitle")}</p>
        <div className="mt-8 rounded-card border border-line bg-white p-5 sm:p-8">
          {isStaff ? (
            <StaffNotice next="/post/item" />
          ) : user.profile.role === "sender" && user.profile.kyc_status !== "approved" ? (
            <div className="space-y-4 rounded-card border border-warning/30 bg-warning-bg p-5">
              <h2 className="flex items-center gap-3 text-lg font-bold"><IconBox icon={ShieldCheck} tone="white" />{t("post.kycGate.title")}</h2>
              <p className="text-ink-muted">
                {t(`post.kycGate.${user.profile.kyc_status === "pending" ? "pending" : user.profile.kyc_status === "rejected" ? "rejected" : "not_submitted"}`, {
                  reason: user.profile.kyc_rejection_reason ?? "",
                })}
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                {user.profile.kyc_status !== "pending" && (
                  <Link href="/dashboard/kyc" className="btn-primary w-full text-center sm:w-auto">
                    {t("post.kycGate.button")}
                  </Link>
                )}
                <Link href="/dashboard" className="btn-secondary w-full text-center sm:w-auto">
                  {t("post.kycGate.dashboard")}
                </Link>
              </div>
            </div>
          ) : user.profile.role === "sender" ? (
            <ItemForm
              userId={user.id}
              tripId={tripId && /^[0-9a-f-]{36}$/i.test(tripId) ? tripId : undefined}
              defaults={{ from: str(sp.from), to: str(sp.to), date: str(sp.date), kg: str(sp.kg), heavy: str(sp.size) === "xl" }}
            />
          ) : (
            <RoleSwitchCard to="sender" />
          )}
        </div>
      </div>
    </section>
  );
}

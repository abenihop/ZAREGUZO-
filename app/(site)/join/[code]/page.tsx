import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { Gift, Package, Plane, ShieldCheck } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import { getTranslations } from "@/lib/i18n/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const generateMetadata = localizedMetadata({
  title: "You're invited to Zareguzo",
  description: "Send parcels to Ethiopia with ID-verified travellers already flying your route. Payment protected by escrow.",
  robots: { index: false },
}, "meta.titles.join");

const CODE = /^[A-HJ-NP-Z2-9]{8}$/;

export default async function JoinPage({ params }: PageProps<"/join/[code]">) {
  const { code: raw } = await params;
  const code = raw.trim().toUpperCase();
  const { t } = await getTranslations();
  const [user, inviter] = await Promise.all([
    getCurrentUser(),
    CODE.test(code) ? (await createClient()).rpc("referral_inviter", { p_code: code }).then((r) => r.data || null) : Promise.resolve(null),
  ]);
  const signedIn = user?.profile?.account_status === "active";

  return (
    <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="card p-4 sm:p-6 bg-white text-center sm:p-10">
        <IconBox icon={Gift} size="xl" tone="blue" className="mx-auto" />
        <h1 className="h1-page mt-4">
          {inviter ? t("referral.join.titleNamed", { name: inviter }) : t("referral.join.title")}
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-ink-muted">{t("referral.join.body")}</p>

        <ul className="mx-auto mt-6 grid max-w-lg gap-3 text-left sm:grid-cols-3">
          {[
            { icon: Package, text: t("referral.join.point1") },
            { icon: Plane, text: t("referral.join.point2") },
            { icon: ShieldCheck, text: t("referral.join.point3") },
          ].map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-2 rounded-lg bg-surface p-3 text-sm">
              <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" /> {text}
            </li>
          ))}
        </ul>

        {signedIn ? (
          <div className="mt-8">
            <p className="text-sm text-ink-muted">{t("referral.join.alreadyMember")}</p>
            <Link href="/dashboard" className="btn-primary mt-3 w-full sm:w-auto">{t("nav.dashboard")}</Link>
          </div>
        ) : (
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link href={inviter ? `/signup?ref=${code}` : "/signup"} className="btn-primary w-full sm:w-auto">{t("referral.join.cta")}</Link>
            <Link href="/how-it-works" className="btn-secondary w-full sm:w-auto">{t("referral.join.how")}</Link>
          </div>
        )}
        {!inviter && <p className="mt-4 text-xs text-ink-muted">{t("referral.join.invalid")}</p>}
      </div>
    </section>
  );
}

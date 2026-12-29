import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { IconBox } from "@/components/ui/IconBox";
import type { Translator } from "@/lib/i18n/translate";
import type { UserRow } from "@/types/database";

/** Shown instead of a post form until the member's ID check is approved. */
export function KycGate({ t, kind, profile }: { t: Translator; kind: "item" | "trip"; profile: Pick<UserRow, "kyc_status" | "kyc_rejection_reason"> }) {
  const state = profile.kyc_status === "pending" ? "pending" : profile.kyc_status === "rejected" ? "rejected" : "not_submitted";
  const body =
    kind === "trip"
      ? t(`post.kycGate.trip.${state}`, { reason: profile.kyc_rejection_reason ?? "" })
      : t(`post.kycGate.${state}`, { reason: profile.kyc_rejection_reason ?? "" });
  return (
    <div className="space-y-4 rounded-card border border-warning/30 bg-warning-bg p-5" data-testid="kyc-gate">
      <h2 className="flex items-center gap-3 text-lg font-bold"><IconBox icon={ShieldCheck} tone="white" />{t("post.kycGate.title")}</h2>
      <p className="text-ink-muted">{body}</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        {state !== "pending" && (
          <Link href="/dashboard/kyc" className="btn-primary w-full text-center sm:w-auto">
            {kind === "trip" ? t("post.kycGate.verifyId") : t("post.kycGate.button")}
          </Link>
        )}
        <Link href="/dashboard" className="btn-secondary w-full text-center sm:w-auto">
          {t("post.kycGate.dashboard")}
        </Link>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { KycReviewQueue } from "@/components/kyc/KycReviewQueue";
import type { KycStatus } from "@/types/database";

export const metadata: Metadata = { title: "ID checks", robots: { index: false } };

const STATUSES: KycStatus[] = ["pending", "rejected", "approved"];

/** ID-check review for hub staff (admins use /admin/kyc). */
export default async function HubKycPage({ searchParams }: PageProps<"/hub/kyc">) {
  await requireRole(["hub_staff", "admin"], "/hub/kyc");
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status) ?? "pending";
  return (
    <section className="container-page py-12 lg:py-16">
      <Link href="/hub" className="btn-ghost gap-2 text-sm">
        <ArrowLeft aria-hidden className="h-4 w-4" /> Handovers
      </Link>
      <h1 className="h1-page mt-2">ID checks</h1>
      <KycReviewQueue basePath="/hub/kyc" status={status} accountLinks={false} />
    </section>
  );
}

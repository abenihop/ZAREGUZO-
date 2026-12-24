import type { Metadata } from "next";
import { PageTitle } from "@/components/admin/ui";
import { KycReviewQueue } from "@/components/kyc/KycReviewQueue";
import type { KycStatus } from "@/types/database";

export const metadata: Metadata = { title: "KYC review" };

const STATUSES: KycStatus[] = ["pending", "rejected", "approved"];

export default async function KycQueue({ searchParams }: PageProps<"/admin/kyc">) {
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status) ?? "pending";
  return (
    <>
      <PageTitle title="KYC review" hint="Compare each selfie with the ID photo. Admins and hub staff can review ID checks." />
      <KycReviewQueue basePath="/admin/kyc" status={status} accountLinks />
    </>
  );
}

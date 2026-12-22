import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate, todayIso } from "@/lib/format";
import { EmptyRow, PageTitle, StatusBadge } from "@/components/admin/ui";
import { KycDecision } from "@/components/admin/KycDecision";
import type { KycStatus } from "@/types/database";

export const metadata: Metadata = { title: "KYC review" };

const TYPE_LABEL: Record<string, string> = {
  passport: "Passport",
  driving_licence: "UK driving licence",
  arc: "ARC (UK)",
  travel_document: "UK Home Office travel document",
  fayda: "Fayda (Ethiopia)",
  national_id: "National ID",
};
const TABS: KycStatus[] = ["pending", "rejected", "approved"];

export default async function KycQueue({ searchParams }: PageProps<"/admin/kyc">) {
  const sp = await searchParams;
  const status = TABS.find((s) => s === sp.status) ?? "pending";
  const supabase = await createClient();

  const { data: users } = await supabase
    .from("users")
    .select("id, full_name, email, country, role, kyc_status, kyc_rejection_reason, kyc_reviewed_at, updated_at")
    .eq("kyc_status", status)
    .order("updated_at", { ascending: status === "pending" })
    .limit(30);

  const ids = (users ?? []).map((u) => u.id);
  const { data: docs } = ids.length
    ? await supabase.from("kyc_documents").select("*").in("user_id", ids).order("uploaded_at", { ascending: false })
    : { data: [] };

  // Short-lived links to the private files; only admins can create them.
  const paths = (docs ?? []).map((d) => d.file_url).filter((p): p is string => Boolean(p));
  const { data: signed } = paths.length
    ? await supabase.storage.from("kyc-documents").createSignedUrls(paths, 600)
    : { data: [] };
  const urlFor = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  const today = todayIso();

  return (
    <>
      <PageTitle title="KYC review" hint="Only administrators can see ID documents. Files are deleted automatically 30 days after upload." />
      <div className="mt-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link key={t} href={`/admin/kyc?status=${t}`} className={t === status ? "btn-primary px-4 text-sm" : "btn-secondary px-4 text-sm"}>
            {t[0].toUpperCase() + t.slice(1)}
          </Link>
        ))}
      </div>

      <div className="mt-6 space-y-6">
        {(users ?? []).length === 0 && <EmptyRow>Nothing here.</EmptyRow>}
        {(users ?? []).map((u) => {
          const mine = (docs ?? []).filter((d) => d.user_id === u.id);
          return (
            <article key={u.id} className="rounded-card border border-line bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-lg font-extrabold">{u.full_name || "(no name)"}</h2>
                  <p className="break-all text-sm text-ink-muted">
                    {u.email} · {u.country ?? "—"} · {u.role}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={u.kyc_status} />
                  <Link href={`/admin/users/${u.id}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600">
                    Account →
                  </Link>
                </div>
              </div>
              {u.kyc_status === "rejected" && u.kyc_rejection_reason && (
                <p className="mt-2 text-sm text-danger">Rejected: {u.kyc_rejection_reason}</p>
              )}

              <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
                <ul className="space-y-3">
                  {mine.length === 0 && <li className="text-sm text-ink-muted">No documents on file.</li>}
                  {mine.map((d) => {
                    const url = d.file_url ? urlFor.get(d.file_url) : undefined;
                    const isPdf = d.file_url?.toLowerCase().endsWith(".pdf");
                    const expired = d.expiry_date !== null && d.expiry_date < today;
                    return (
                      <li key={d.id} className="rounded-lg border border-line bg-surface p-3">
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
                          <div><dt className="text-ink-muted">Type</dt><dd className="font-semibold">{TYPE_LABEL[d.document_type]}</dd></div>
                          <div><dt className="text-ink-muted">Number</dt><dd className="break-all font-mono">{d.document_number}</dd></div>
                          <div>
                            <dt className="text-ink-muted">Expiry</dt>
                            <dd className={expired ? "font-bold text-danger" : ""}>
                              {d.document_type === "fayda" ? "None (Fayda)" : d.expiry_date ? `${formatDate(d.expiry_date, "en", false)}${expired ? " — expired" : ""}` : "Not given"}
                            </dd>
                          </div>
                          <div><dt className="text-ink-muted">Uploaded</dt><dd>{formatDate(d.uploaded_at.slice(0, 10), "en", false)}</dd></div>
                        </dl>
                        <div className="mt-3">
                          {d.deleted_at ? (
                            <p className="text-sm text-ink-muted">File deleted on {formatDate(d.deleted_at.slice(0, 10), "en", false)} (30-day rule).</p>
                          ) : !url ? (
                            <p className="text-sm text-danger">File could not be loaded.</p>
                          ) : isPdf ? (
                            <a href={url} target="_blank" rel="noreferrer" className="btn-secondary">Open PDF ↗</a>
                          ) : (
                            <a href={url} target="_blank" rel="noreferrer" className="block">
                              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from private storage */}
                              <img src={url} alt={`${TYPE_LABEL[d.document_type]} uploaded by ${u.full_name}`} loading="lazy" decoding="async" className="max-h-80 w-full rounded-lg border border-line bg-white object-contain" />
                            </a>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {u.kyc_status === "pending" ? (
                  <KycDecision userId={u.id} fullName={u.full_name} />
                ) : (
                  <p className="text-sm text-ink-muted">
                    Reviewed {u.kyc_reviewed_at ? formatDate(u.kyc_reviewed_at.slice(0, 10), "en", false) : "—"}. A new upload puts the account back in review.
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

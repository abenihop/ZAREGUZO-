import "server-only";
import Link from "next/link";
import { FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getTranslations } from "@/lib/i18n/server";
import { formatDate, todayIso } from "@/lib/format";
import { EmptyRow, StatusBadge } from "@/components/admin/ui";
import { ZoomImage } from "./ZoomImage";
import { KycReviewPanel } from "./KycReviewPanel";
import type { KycDocumentRow, KycStatus } from "@/types/database";

type QueueDoc = Omit<KycDocumentRow, "user_id">;
type QueueUser = {
  id: string;
  full_name: string;
  country: string | null;
  role: string;
  email: string | null;
  kyc_status: KycStatus;
  kyc_rejection_reason: string | null;
  kyc_reviewed_at: string | null;
  documents: QueueDoc[];
};

const TABS: KycStatus[] = ["pending", "rejected", "approved"];

/** The ID-check review queue, shared by /admin/kyc (admins) and /hub/kyc (hub staff). */
export async function KycReviewQueue({ basePath, status, accountLinks }: { basePath: string; status: KycStatus; accountLinks: boolean }) {
  const { t, locale } = await getTranslations();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("kyc_review_queue", { p_status: status, p_limit: 30 });
  const users = (data as unknown as QueueUser[] | null) ?? [];

  // Short-lived links to the files (10 minutes); never public URLs.
  const live = users.flatMap((u) => u.documents.filter((d) => !d.deleted_at));
  const idPaths = live.map((d) => d.file_url).filter((p): p is string => Boolean(p));
  const selfiePaths = live.filter((d) => !d.selfie_deleted_at).map((d) => d.selfie_file_url).filter((p): p is string => Boolean(p));
  const [ids, selfies] = await Promise.all([
    idPaths.length ? supabase.storage.from("kyc-documents").createSignedUrls(idPaths, 600) : Promise.resolve({ data: [] }),
    selfiePaths.length ? supabase.storage.from("kyc-selfies").createSignedUrls(selfiePaths, 600) : Promise.resolve({ data: [] }),
  ]);
  const idUrl = new Map((ids.data ?? []).map((s) => [s.path, s.signedUrl]));
  const selfieUrl = new Map((selfies.data ?? []).map((s) => [s.path, s.signedUrl]));
  const today = todayIso();
  const date = (d: string | null) => (d ? formatDate(d.slice(0, 10), locale, false) : "—");

  return (
    <>
      <div className="mt-4 flex flex-wrap gap-2">
        {TABS.map((s) => (
          <Link key={s} href={`${basePath}?status=${s}`} className={s === status ? "btn-primary px-4 text-sm" : "btn-secondary px-4 text-sm"}>
            {s[0].toUpperCase() + s.slice(1)}
          </Link>
        ))}
      </div>
      {error && <p className="mt-4 text-danger">{error.message}</p>}

      <div className="mt-6 space-y-6">
        {users.length === 0 && <EmptyRow>Nothing here.</EmptyRow>}
        {users.map((u) => {
          const doc = u.documents[0];
          const older = u.documents.slice(1);
          const idLink = doc?.file_url && !doc.deleted_at ? idUrl.get(doc.file_url) : undefined;
          const selfieLink = doc?.selfie_file_url && !doc.selfie_deleted_at && !doc.deleted_at ? selfieUrl.get(doc.selfie_file_url) : undefined;
          const isPdf = doc?.file_url?.toLowerCase().endsWith(".pdf");
          const expired = !!doc?.expiry_date && doc.expiry_date < today;
          return (
            <article key={u.id} className="rounded-card border border-line bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">{t("kyc.admin.account_name")}</p>
                  <h2 className="text-xl font-extrabold">{u.full_name || "(no name)"}</h2>
                  <p className="break-all text-sm text-ink-muted">
                    {[u.email, u.country, u.role].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={u.kyc_status} />
                  {accountLinks && (
                    <Link href={`/admin/users/${u.id}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-600">
                      Account →
                    </Link>
                  )}
                </div>
              </div>
              {u.kyc_status === "rejected" && u.kyc_rejection_reason && <p className="mt-2 text-sm text-danger">Rejected: {u.kyc_rejection_reason}</p>}

              {!doc ? (
                <p className="mt-4 text-sm text-ink-muted">No documents on file.</p>
              ) : (
                <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
                  <div className="min-w-0">
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg bg-surface p-3 text-sm sm:grid-cols-4">
                      <div><dt className="text-ink-muted">{t("kyc.admin.type")}</dt><dd className="font-semibold">{t(`kycPage.types.${doc.document_type}`)}</dd></div>
                      <div><dt className="text-ink-muted">{t("kyc.admin.number")}</dt><dd className="break-all font-mono">{doc.document_number}</dd></div>
                      <div>
                        <dt className="text-ink-muted">{t("kyc.admin.expiry")}</dt>
                        <dd className={expired ? "font-bold text-danger" : ""}>
                          {doc.document_type === "fayda" ? t("kyc.admin.none_fayda") : doc.expiry_date ? `${date(doc.expiry_date)}${expired ? ` — ${t("kyc.admin.expired")}` : ""}` : t("kyc.admin.not_given")}
                        </dd>
                      </div>
                      <div><dt className="text-ink-muted">{t("kyc.admin.uploaded")}</dt><dd>{date(doc.uploaded_at)}</dd></div>
                    </dl>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      {idLink && !isPdf ? (
                        <ZoomImage src={idLink} alt={`${t("kyc.admin.id_document")}: ${u.full_name}`} label={`🪪 ${t("kyc.admin.id_document")}`} zoomLabel={t("kyc.selfie.zoom")} closeLabel={t("kyc.selfie.close")} fit="contain" />
                      ) : (
                        <figure className="min-w-0">
                          <figcaption className="mb-1.5 text-sm font-bold">🪪 {t("kyc.admin.id_document")}</figcaption>
                          <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-card border border-dashed border-line bg-surface p-3 text-center text-sm text-ink-muted">
                            {idLink && isPdf ? (
                              <a href={idLink} target="_blank" rel="noreferrer" className="btn-secondary"><FileText aria-hidden className="h-5 w-5" /> Open PDF ↗</a>
                            ) : (
                              t("kyc.admin.file_missing")
                            )}
                          </div>
                        </figure>
                      )}
                      {selfieLink ? (
                        <ZoomImage src={selfieLink} alt={`${t("kyc.admin.selfie")}: ${u.full_name}`} label={`📸 ${t("kyc.admin.selfie")}`} zoomLabel={t("kyc.selfie.zoom")} closeLabel={t("kyc.selfie.close")} />
                      ) : (
                        <figure className="min-w-0">
                          <figcaption className="mb-1.5 text-sm font-bold">📸 {t("kyc.admin.selfie")}</figcaption>
                          <div className="flex aspect-[4/3] items-center justify-center rounded-card border border-dashed border-line bg-surface p-3 text-center text-sm text-ink-muted">
                            {doc.selfie_file_url ? t("kyc.admin.file_missing") : t("kyc.admin.no_selfie")}
                          </div>
                        </figure>
                      )}
                    </div>
                    {older.length > 0 && (
                      <p className="mt-3 text-xs text-ink-muted">
                        Earlier submissions: {older.map((o) => `${t(`kycPage.types.${o.document_type}`)} (${date(o.uploaded_at)})`).join(", ")}
                      </p>
                    )}
                  </div>

                  {u.kyc_status === "pending" ? (
                    <KycReviewPanel
                      userId={u.id}
                      documentId={doc.deleted_at ? null : doc.id}
                      fullName={u.full_name}
                      isFayda={doc.document_type === "fayda"}
                      hasSelfie={!!selfieLink || (!!doc.selfie_file_url && !doc.selfie_deleted_at)}
                      checks={{ name_match_confirmed: doc.name_match_confirmed, expiry_checked: doc.expiry_checked, face_match_confirmed: doc.face_match_confirmed }}
                      notes={doc.review_notes ?? ""}
                    />
                  ) : (
                    <div className="space-y-2 text-sm text-ink-muted">
                      <p>Reviewed {date(u.kyc_reviewed_at)}. A new upload puts the account back in review.</p>
                      {doc.review_notes && <p className="rounded-lg bg-surface p-3 text-ink">{doc.review_notes}</p>}
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}

import Link from "next/link";

export function PageTitle({ title, hint, children }: { title: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="h2-section">{title}</h1>
        {hint && <p className="mt-1 text-sm text-ink-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export function Stat({ label, value, href, tone }: { label: string; value: string | number; href?: string; tone?: "danger" | "warning" }) {
  const body = (
    <>
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className={`mt-1 text-2xl font-extrabold ${tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : ""}`}>{value}</dd>
    </>
  );
  return href ? (
    <Link href={href} className="card block bg-white p-4">
      {body}
    </Link>
  ) : (
    <div className="rounded-card border border-line bg-white p-4">{body}</div>
  );
}

export const EmptyRow = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-card border border-dashed border-line p-6 text-center text-ink-muted">{children}</p>
);

/** Filter form that submits as GET so filters live in the URL. */
export function FilterBar({ children }: { children: React.ReactNode }) {
  return (
    <form method="get" className="mt-5 grid gap-3 rounded-card border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
      {children}
      <button type="submit" className="btn-primary w-full">
        Apply
      </button>
    </form>
  );
}

const TONE: Record<string, string> = {
  approved: "badge-success", active: "badge-success", delivered: "badge-success", released: "badge-success", sent: "badge-success",
  resolved_traveler: "badge-success", resolved_sender: "badge-success", resolved_split: "badge-success", closed: "badge-info",
  pending: "badge-warning", pending_traveller_approval: "badge-warning", pending_payment: "badge-warning", open: "badge-warning", under_review: "badge-info", not_submitted: "badge-warning",
  paid_escrow: "badge-info", held_in_escrow: "badge-info", handed_to_traveler: "badge-info", in_transit: "badge-info", inactive: "badge-warning",
  rejected: "badge-danger", suspended: "badge-danger", banned: "badge-danger", disputed: "badge-danger", cancelled: "badge-danger",
  refunded: "badge-danger", failed: "badge-danger",
};

export function StatusBadge({ status }: { status: string }) {
  return <span className={TONE[status] ?? "badge-info"}>{status.replace(/_/g, " ")}</span>;
}

export function Pager({ page, hasMore, params }: { page: number; hasMore: boolean; params: Record<string, string | undefined> }) {
  const href = (p: number) => `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([, v]) => v)), page: String(p) } as Record<string, string>)}`;
  return (
    <div className="mt-4 flex justify-between gap-3">
      {page > 1 ? <Link href={href(page - 1)} className="btn-secondary">← Newer</Link> : <span />}
      {hasMore && <Link href={href(page + 1)} className="btn-secondary">Older →</Link>}
    </div>
  );
}

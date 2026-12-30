/** Grey pulsing placeholders shown while a page's data loads. */
export const Bone = ({ className = "" }: { className?: string }) => <span aria-hidden className={`block animate-pulse rounded-md bg-[#E2E8F0] ${className}`} />;

/** Matches a journey card: route, traveller, details, button. */
export function JourneyCardSkeleton() {
  return (
    <li className="list-none rounded-card border border-line bg-surface p-5">
      <div className="flex items-center gap-3">
        <Bone className="h-10 w-10 rounded-full" />
        <div className="flex-1 space-y-2">
          <Bone className="h-4 w-2/3" />
          <Bone className="h-3 w-1/3" />
        </div>
      </div>
      <Bone className="mt-5 h-5 w-4/5" />
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Bone className="h-10" />
        <Bone className="h-10" />
        <Bone className="h-10" />
      </div>
      <Bone className="mt-5 h-11 w-full rounded-full" />
    </li>
  );
}

/** Matches a blog card: cover image, title, two lines, date. */
export function ArticleCardSkeleton() {
  return (
    <li className="list-none overflow-hidden rounded-card border border-line bg-surface">
      <Bone className="aspect-[16/9] w-full rounded-none" />
      <div className="space-y-3 p-5">
        <Bone className="h-5 w-4/5" />
        <Bone className="h-3 w-full" />
        <Bone className="h-3 w-2/3" />
        <Bone className="h-3 w-1/4" />
      </div>
    </li>
  );
}

/** Matches a dashboard row: title and status badge. */
export function RowSkeleton() {
  return (
    <li className="flex list-none items-center justify-between gap-4 rounded-card border border-line bg-white p-4">
      <div className="flex-1 space-y-2">
        <Bone className="h-4 w-1/2" />
        <Bone className="h-3 w-1/3" />
      </div>
      <Bone className="h-6 w-20 rounded-full" />
    </li>
  );
}

export function JourneyGridSkeleton({ n = 6 }: { n?: number }) {
  return (
    <ul aria-hidden className="mt-6 grid gap-4 lg:gap-6 sm:grid-cols-2 lg:grid-cols-3" data-testid="skeleton">
      {Array.from({ length: n }, (_, i) => <JourneyCardSkeleton key={i} />)}
    </ul>
  );
}

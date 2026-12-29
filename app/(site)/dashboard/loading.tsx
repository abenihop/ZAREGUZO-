import { Bone, RowSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" className="container-page py-8 lg:py-12">
      <Bone className="h-9 w-1/2 max-w-sm" />
      <Bone className="mt-3 h-4 w-2/3 max-w-md" />
      <Bone className="mt-6 h-20 w-full rounded-card" />
      <div className="mt-8 grid gap-8 lg:grid-cols-2" data-testid="skeleton">
        {[0, 1].map((s) => (
          <div key={s}>
            <Bone className="h-6 w-40" />
            <ul className="mt-4 space-y-3">
              {Array.from({ length: 3 }, (_, i) => <RowSkeleton key={i} />)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

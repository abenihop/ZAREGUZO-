import { Bone } from "@/components/ui/Skeleton";

/** Shown while any page without its own skeleton loads: a title and a few blocks, never a blank screen. */
export default function Loading() {
  return (
    <div aria-busy="true" className="container-page py-12 lg:py-16" data-testid="skeleton">
      <Bone className="h-4 w-40" />
      <Bone className="mt-6 h-10 w-2/3 max-w-lg" />
      <Bone className="mt-4 h-4 w-full max-w-xl" />
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Bone key={i} className="h-40 rounded-card" />
        ))}
      </div>
    </div>
  );
}

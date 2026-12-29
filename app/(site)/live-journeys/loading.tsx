import { Bone, JourneyGridSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div aria-busy="true">
      <section className="border-b border-line bg-surface">
        <div className="container-page py-10 lg:py-12">
          <Bone className="h-10 w-2/3 max-w-md" />
          <Bone className="mt-4 h-4 w-full max-w-xl" />
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }, (_, i) => <Bone key={i} className="h-12" />)}
          </div>
        </div>
      </section>
      <div className="container-page py-8 lg:py-10">
        <Bone className="h-5 w-40" />
        <JourneyGridSkeleton />
      </div>
    </div>
  );
}

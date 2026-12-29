import { ArticleCardSkeleton, Bone } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div aria-busy="true">
      <section className="bg-tint-cyan">
        <div className="container-page py-12 lg:py-16">
          <Bone className="h-6 w-24 rounded-full" />
          <Bone className="mt-4 h-10 w-2/3 max-w-lg" />
          <Bone className="mt-4 h-4 w-full max-w-xl" />
        </div>
      </section>
      <div className="container-page py-12 lg:py-16">
        <Bone className="h-7 w-48" />
        <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" data-testid="skeleton">
          {Array.from({ length: 3 }, (_, i) => <ArticleCardSkeleton key={i} />)}
        </ul>
      </div>
    </div>
  );
}

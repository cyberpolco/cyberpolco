import { Skeleton, SkeletonText } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <>
      {/* .dark only switches the skeleton bars to their light-on-dark version */}
      <div className="dark bg-brand-dark">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-16 pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14 lg:px-8 lg:py-16">
          <div>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-6 h-12 w-3/4" />
            <Skeleton className="mt-5 h-6 w-full max-w-md" />
            <Skeleton className="mt-8 h-11 w-44" />
          </div>
          <div className="mx-auto aspect-[14/11] w-full max-w-xl lg:max-w-none" />
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-5 py-16 lg:px-8 lg:py-20">
        <SkeletonText lines={8} />
      </div>
    </>
  );
}

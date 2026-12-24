import { SkeletonBone } from './SkeletonParts';

/** First full-screen stage: text at the bottom left, model and years on the right. */
export default function ServerHistorySkeleton() {
  return (
    <div
      aria-hidden="true"
      className="max-w-360 xl:px-30 min-[69rem]:pb-16 relative mx-auto flex h-svh w-full animate-pulse flex-col justify-end px-4 pb-28 motion-reduce:animate-none sm:px-8"
    >
      <SkeletonBone className="absolute top-32 h-7 w-72 rounded-lg max-sm:hidden" />
      <div className="absolute inset-x-4 top-24 flex gap-1.5 sm:hidden">
        {[1, 2, 3, 4].map((i) => (
          <SkeletonBone key={i} className="h-[3px] flex-1 rounded-full" />
        ))}
      </div>
      <div className="xl:right-30 absolute right-8 top-1/2 flex h-80 -translate-y-1/2 flex-col items-end justify-between max-sm:hidden">
        {[1, 2, 3, 4].map((i) => (
          <SkeletonBone key={i} className="h-5 w-12 rounded-md" />
        ))}
      </div>
      <SkeletonBone className="min-[69rem]:right-64 min-[69rem]:size-80 absolute right-32 top-40 size-56 rounded-full max-sm:hidden" />

      <SkeletonBone className="h-[clamp(4rem,min(11vw,18svh),9.5rem)] w-3/5 max-w-lg rounded-3xl" />
      <SkeletonBone className="mt-5 h-10 w-4/5 max-w-xl rounded-xl md:h-14" />
      <div className="mt-5 max-w-xl space-y-3">
        <SkeletonBone className="h-4 w-full rounded-lg" />
        <SkeletonBone className="h-4 w-2/3 rounded-lg" />
      </div>
      <SkeletonBone className="mt-7 h-11 w-48 rounded-xl" />
    </div>
  );
}

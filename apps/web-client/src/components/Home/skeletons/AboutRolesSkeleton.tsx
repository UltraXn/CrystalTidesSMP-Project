import { SkeletonBone, SkeletonSection } from './SkeletonParts';

export default function AboutRolesSkeleton() {
  return (
    <SkeletonSection>
      {/* Steps */}
      <div className="grid gap-8 md:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="space-y-3 border-l border-white/10 pl-6">
            <SkeletonBone className="h-7 w-3/5 rounded-lg" />
            <SkeletonBone className="h-4 w-full rounded-lg" />
            <SkeletonBone className="h-4 w-4/5 rounded-lg" />
          </div>
        ))}
      </div>

      {/* Branches and the selected one */}
      <div className="mt-20 grid gap-6 lg:grid-cols-[17.5rem_1fr]">
        <div className="max-lg:flex max-lg:gap-3 max-lg:overflow-hidden">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex h-20 items-center gap-4 px-4 max-lg:shrink-0">
              <SkeletonBone className="size-7 shrink-0 rounded-lg" />
              <div className="space-y-2">
                <SkeletonBone className="h-4 w-36 rounded-md" />
                <SkeletonBone className="h-3 w-24 rounded-md" />
              </div>
            </div>
          ))}
        </div>
        <div>
          <div className="flex items-center gap-5">
            <SkeletonBone className="size-14 shrink-0 rounded-xl" />
            <SkeletonBone className="h-11 w-3/5 rounded-xl" />
          </div>
          <div className="max-w-3xl space-y-3 py-8">
            <SkeletonBone className="h-4 w-full rounded-lg" />
            <SkeletonBone className="h-4 w-3/4 rounded-lg" />
          </div>
          <div className="grid gap-10 md:grid-cols-2">
            <SkeletonBone className="mx-auto size-64 rounded-full" />
            <div className="space-y-5">
              {[1, 2, 3, 4, 5].map((i) => (
                <SkeletonBone key={i} className="h-8 w-full rounded-lg" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </SkeletonSection>
  );
}

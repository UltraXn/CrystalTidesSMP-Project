import { SkeletonBone, SkeletonSection } from './SkeletonParts';

export default function StaffShowcaseSkeleton() {
  return (
    <SkeletonSection>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="border-l border-white/10 pl-6">
            <SkeletonBone className="size-24 rounded-full" />
            <SkeletonBone className="mt-4 h-7 w-40 rounded-lg" />
            <SkeletonBone className="mt-3 h-4 w-20 rounded-md" />
            <SkeletonBone className="mt-4 h-4 w-full rounded-lg" />
            <SkeletonBone className="mt-3 h-4 w-3/4 rounded-lg" />
          </div>
        ))}
      </div>

      {/* Discord community */}
      <div className="mt-20 grid gap-10 lg:grid-cols-2">
        <div>
          <SkeletonBone className="h-24 w-4/5 rounded-2xl" />
          <SkeletonBone className="mt-6 h-4 w-full rounded-lg" />
          <SkeletonBone className="mt-3 h-4 w-3/4 rounded-lg" />
          <SkeletonBone className="h-13 mt-8 w-56 rounded-xl" />
        </div>
        <div>
          <div className="grid grid-cols-2 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <SkeletonBone key={i} className="h-7 rounded-lg" />
            ))}
          </div>
          <SkeletonBone className="mt-8 h-36 rounded-3xl" />
        </div>
      </div>
    </SkeletonSection>
  );
}

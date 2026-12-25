import { SkeletonBone, SkeletonSection } from './SkeletonParts';

export default function SuggestionsSkeleton() {
  return (
    <SkeletonSection intro={false}>
      <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
        {/* Poll and latest suggestions */}
        <div>
          <SkeletonBone className="h-10 w-56 rounded-xl" />
          <div className="mt-6 space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <SkeletonBone key={i} className="h-13 rounded-xl" />
            ))}
          </div>
          <SkeletonBone className="mt-16 h-10 w-64 rounded-xl" />
          <div className="mt-6 divide-y divide-white/10">
            {[1, 2, 3].map((i) => (
              <div key={i} className="space-y-3 py-6">
                <SkeletonBone className="h-5 w-40 rounded-lg" />
                <SkeletonBone className="h-4 w-full rounded-lg" />
              </div>
            ))}
          </div>
        </div>

        {/* Form */}
        <div className="space-y-6">
          <SkeletonBone className="h-10 w-64 rounded-xl" />
          <SkeletonBone className="h-4 w-4/5 rounded-lg" />
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-3">
              <SkeletonBone className="h-4 w-28 rounded-md" />
              <SkeletonBone className="h-13 rounded-lg" />
            </div>
          ))}
          <SkeletonBone className="h-48 rounded-lg" />
          <SkeletonBone className="h-13 rounded-xl" />
        </div>
      </div>
    </SkeletonSection>
  );
}

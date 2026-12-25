import { SkeletonBone, SkeletonSection } from './SkeletonParts';

export default function BlogSkeleton() {
  return (
    <SkeletonSection intro={false}>
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="h-95 flex flex-col justify-between rounded-3xl border border-white/10 p-8 lg:col-span-2 lg:row-span-2">
          <SkeletonBone className="h-5 w-24 rounded-md" />
          <div className="space-y-4">
            <SkeletonBone className="h-9 w-3/4 rounded-xl" />
            <SkeletonBone className="h-5 w-1/2 rounded-lg" />
          </div>
        </div>
        {[1, 2].map((i) => (
          <div
            key={i}
            className="flex min-h-40 flex-col justify-between rounded-3xl border border-white/10 p-6"
          >
            <SkeletonBone className="h-4 w-16 rounded-md" />
            <SkeletonBone className="h-7 w-4/5 rounded-lg" />
            <SkeletonBone className="h-4 w-24 rounded-md" />
          </div>
        ))}
      </div>
    </SkeletonSection>
  );
}

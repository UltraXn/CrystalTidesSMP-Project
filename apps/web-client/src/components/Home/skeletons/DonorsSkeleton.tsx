import { DonorWheelBones } from '../../Skeletons/SkeletonBlocks';
import { SkeletonBone, SkeletonSection } from './SkeletonParts';

export default function DonorsSkeleton() {
  return (
    <SkeletonSection>
      {/* Latest donations */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <SkeletonBone className="h-10 w-72 rounded-xl" />
        <SkeletonBone className="h-13 w-56 rounded-xl" />
      </div>
      <div className="mt-6 divide-y divide-white/10">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="flex h-20 items-center justify-between gap-4">
            <SkeletonBone className="h-5 w-40 rounded-lg" />
            <SkeletonBone className="h-6 w-20 rounded-lg" />
          </div>
        ))}
      </div>

      {/* Donor wheel */}
      <div className="mt-20">
        <DonorWheelBones />
      </div>
    </SkeletonSection>
  );
}

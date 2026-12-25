import { RuleBones } from '../../Skeletons/SkeletonBlocks';
import { SkeletonBone, SkeletonSection } from './SkeletonParts';

export default function RulesSkeleton() {
  return (
    <SkeletonSection>
      {/* Search and filters */}
      <SkeletonBone className="h-15 w-full rounded-2xl" />
      <div className="mt-5 flex flex-wrap gap-2.5">
        {['w-20', 'w-28', 'w-24', 'w-32', 'w-24'].map((width, i) => (
          <SkeletonBone key={i} className={`h-10 ${width} rounded-full`} />
        ))}
      </div>

      <div className="mt-8">
        <RuleBones />
      </div>
    </SkeletonSection>
  );
}

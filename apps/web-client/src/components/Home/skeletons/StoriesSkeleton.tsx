import { CardBones } from '../../Skeletons/SkeletonBlocks';
import { SkeletonSection } from './SkeletonParts';

export default function StoriesSkeleton() {
  return (
    <SkeletonSection>
      <CardBones media className="md:grid-cols-2 lg:grid-cols-3" />
    </SkeletonSection>
  );
}

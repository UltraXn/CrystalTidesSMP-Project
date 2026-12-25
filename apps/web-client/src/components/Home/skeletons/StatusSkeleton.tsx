import { ASIDE_GRID, PAGE_WIDTH } from '../../Layout/pageStyles';
import { HeaderBones, LoadingRegion } from '../../Skeletons/SkeletonBlocks';
import { SkeletonBone } from './SkeletonParts';

export default function StatusSkeleton() {
  return (
    <LoadingRegion>
      <HeaderBones intro />
      <div className={`${PAGE_WIDTH} ${ASIDE_GRID} py-14 md:py-20`}>
        <SkeletonBone className="size-40 rounded-2xl lg:size-52" />
        <div>
          <div className="mb-9 flex flex-wrap items-center justify-between gap-5">
            <SkeletonBone className="h-12 w-full max-w-md rounded-xl" />
            <SkeletonBone className="h-12 w-28 rounded-xl" />
          </div>
          <div className="border-white/8 grid gap-6 border-y py-6 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i}>
                <SkeletonBone className="h-3 w-20 rounded-sm" />
                <SkeletonBone className="mt-5 h-10 w-32 rounded-lg" />
              </div>
            ))}
          </div>
          <SkeletonBone className="mt-9 h-28 w-full rounded-2xl" />
        </div>
      </div>
    </LoadingRegion>
  );
}

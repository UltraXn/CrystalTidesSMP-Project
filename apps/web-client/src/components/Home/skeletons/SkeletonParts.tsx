import type { ReactNode } from 'react';

export const SkeletonBone = ({ className }: Readonly<{ className: string }>) => (
  <div className={`bg-white/8 ${className}`} />
);

/** Same frame as `Section`: title and intro on the left, then the content. */
export function SkeletonSection({
  children,
  intro = true,
}: Readonly<{ children: ReactNode; intro?: boolean }>) {
  return (
    <div
      aria-hidden="true"
      className="max-w-360 xl:px-30 mx-auto w-full animate-pulse px-4 py-16 motion-reduce:animate-none sm:px-8 md:py-24"
    >
      <SkeletonBone className="h-10 w-3/4 max-w-lg rounded-xl md:h-14" />
      {intro && (
        <div className="max-w-190 mt-6 space-y-3">
          <SkeletonBone className="h-4 w-full rounded-lg" />
          <SkeletonBone className="h-4 w-2/3 rounded-lg" />
        </div>
      )}
      <div className="mt-12">{children}</div>
    </div>
  );
}

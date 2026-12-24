import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PAGE_WIDTH } from '../Layout/pageStyles';
import { SkeletonBone } from '../Home/skeletons/SkeletonParts';

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

const CARD = 'rounded-2xl border border-white/10';

interface LoadingRegionProps {
  children: ReactNode;
  /** What is loading, for screen readers. */
  label?: string;
  className?: string;
}

/** Announces the wait to screen readers and hides the decorative bones from them. */
export function LoadingRegion({ children, label, className }: Readonly<LoadingRegionProps>) {
  const { t } = useTranslation();
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label ?? t('common.loading')}</span>
      <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
        {children}
      </div>
    </div>
  );
}

/** Title band of the inner pages, same height as `PageHeader`. */
export function HeaderBones({
  intro = false,
  actions = 0,
}: Readonly<{ intro?: boolean; actions?: number }>) {
  return (
    <div className="border-white/8 border-b pb-14 pt-32 md:pb-24 md:pt-52">
      <div className={PAGE_WIDTH}>
        <SkeletonBone className="md:h-18 h-12 w-4/5 max-w-2xl rounded-xl" />
        {intro && <SkeletonBone className="mt-6 h-5 w-full max-w-xl rounded-lg" />}
        {actions > 0 && (
          <div className="mt-8 flex flex-wrap gap-4">
            {range(actions).map((i) => (
              <SkeletonBone key={i} className="h-12 w-48 rounded-xl" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Stacked rows: threads, tickets, comments, admin lists. */
export function RowBones({
  count = 4,
  avatar = true,
}: Readonly<{ count?: number; avatar?: boolean }>) {
  return (
    <div className="flex flex-col gap-4">
      {range(count).map((i) => (
        <div key={i} className={`${CARD} flex items-center gap-5 p-5`}>
          {avatar && <SkeletonBone className="size-12 shrink-0 rounded-full" />}
          <div className="min-w-0 flex-1">
            <SkeletonBone className="h-5 w-3/5 rounded-lg" />
            <SkeletonBone className="mt-3 h-4 w-2/5 rounded-lg" />
          </div>
          <SkeletonBone className="h-8 w-16 shrink-0 rounded-lg max-sm:hidden" />
        </div>
      ))}
    </div>
  );
}

/** Rows split by thin rules: forum, tickets and the wiki index. */
export function RuledRowBones({
  count = 4,
  figures = 0,
}: Readonly<{ count?: number; figures?: number }>) {
  return (
    <div className="border-white/8 divide-white/8 divide-y border-y">
      {range(count).map((i) => (
        <div key={i} className="flex items-center gap-8 py-8 sm:px-6">
          <div className="min-w-0 flex-1">
            <SkeletonBone className="h-7 w-3/5 max-w-sm rounded-lg" />
            <SkeletonBone className="mt-3 h-4 w-4/5 max-w-md rounded-lg" />
          </div>
          {range(figures).map((n) => (
            <SkeletonBone key={n} className="h-12 w-14 shrink-0 rounded-lg max-sm:hidden" />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Grid of cards. `className` sets the columns; `media` adds the image on top. */
export function CardBones({
  count = 3,
  className = 'md:grid-cols-3',
  media = false,
}: Readonly<{ count?: number; className?: string; media?: boolean }>) {
  return (
    <div className={`grid gap-6 ${className}`}>
      {range(count).map((i) => (
        <div key={i} className="overflow-hidden rounded-3xl border border-white/10">
          {media && <SkeletonBone className="h-52 w-full" />}
          <div className="p-6">
            <SkeletonBone className="h-4 w-24 rounded-md" />
            <SkeletonBone className="mt-5 h-7 w-4/5 rounded-lg" />
            <SkeletonBone className="mt-5 h-4 w-full rounded-lg" />
            <SkeletonBone className="mt-3 h-4 w-3/5 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableBones({ rows = 6 }: Readonly<{ rows?: number }>) {
  return (
    <div className={`${CARD} divide-y divide-white/5 overflow-hidden`}>
      <div className="bg-white/3 flex gap-6 px-6 py-4">
        <SkeletonBone className="h-4 w-1/4 rounded-md" />
        <SkeletonBone className="h-4 w-1/5 rounded-md" />
        <SkeletonBone className="ml-auto h-4 w-16 rounded-md" />
      </div>
      {range(rows).map((i) => (
        <div key={i} className="flex items-center gap-4 px-6 py-4">
          <SkeletonBone className="size-8 shrink-0 rounded-lg" />
          <SkeletonBone className="h-4 w-2/5 rounded-md" />
          <SkeletonBone className="ml-auto h-4 w-16 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function FormBones({ fields = 2 }: Readonly<{ fields?: number }>) {
  return (
    <div className="space-y-6">
      {range(fields).map((i) => (
        <div key={i}>
          <SkeletonBone className="h-4 w-28 rounded-md" />
          <SkeletonBone className="mt-2.5 h-12 w-full rounded-xl" />
        </div>
      ))}
      <SkeletonBone className="h-12 w-full rounded-xl" />
    </div>
  );
}

export function TextBones({ lines = 6 }: Readonly<{ lines?: number }>) {
  const widths = ['w-full', 'w-11/12', 'w-4/5'];
  return (
    <div className="space-y-4">
      {range(lines).map((i) => (
        <SkeletonBone key={i} className={`h-4 rounded-lg ${widths[i % widths.length]}`} />
      ))}
    </div>
  );
}

/** Numbered rules of the rules list. */
export function RuleBones() {
  return (
    <div className="divide-y divide-white/10 border-y border-white/10">
      {range(4).map((i) => (
        <div key={i} className="flex gap-6 py-7">
          <SkeletonBone className="h-12 w-16 shrink-0 rounded-xl" />
          <div className="flex-1">
            <SkeletonBone className="h-7 w-2/5 rounded-lg" />
            <SkeletonBone className="mt-4 h-4 w-4/5 max-w-2xl rounded-lg" />
            <SkeletonBone className="mt-3 h-4 w-3/5 max-w-xl rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DonorWheelBones() {
  return (
    <div className="flex items-center justify-center gap-6 overflow-hidden">
      <SkeletonBone className="h-88 w-60 shrink-0 rounded-3xl opacity-60 max-sm:hidden" />
      <SkeletonBone className="h-110 w-72 shrink-0 rounded-3xl" />
      <SkeletonBone className="h-88 w-60 shrink-0 rounded-3xl opacity-60 max-sm:hidden" />
    </div>
  );
}

export function PollBones() {
  return (
    <div className="rounded-3xl border border-white/10 p-6 sm:p-8">
      <SkeletonBone className="h-4 w-28 rounded-md" />
      <SkeletonBone className="mt-5 h-8 w-4/5 rounded-xl" />
      <div className="mt-8 space-y-4">
        {range(3).map((i) => (
          <SkeletonBone key={i} className="h-14 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

/** Round placeholder of the playstyle radar. */
export function RadarSkeleton() {
  const { t } = useTranslation();
  return (
    <LoadingRegion label={t('about.roles.loading_radar')}>
      <SkeletonBone className="mx-auto size-52 rounded-full" />
    </LoadingRegion>
  );
}

/** Figures of the admin dashboard and the player stats. */
export function StatBones({
  count = 4,
  className = 'sm:grid-cols-2 xl:grid-cols-4',
}: Readonly<{ count?: number; className?: string }>) {
  return (
    <div className={`grid gap-6 ${className}`}>
      {range(count).map((i) => (
        <div key={i} className="rounded-3xl border border-white/10 p-6">
          <SkeletonBone className="size-10 rounded-xl" />
          <SkeletonBone className="mt-6 h-4 w-24 rounded-md" />
          <SkeletonBone className="mt-3 h-8 w-32 rounded-lg" />
        </div>
      ))}
    </div>
  );
}

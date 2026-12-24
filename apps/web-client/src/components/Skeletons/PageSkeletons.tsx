import type { ReactNode } from 'react';
import { ASIDE_GRID, PAGE_WIDTH } from '../Layout/pageStyles';
import { SkeletonBone } from '../Home/skeletons/SkeletonParts';
import {
  CardBones,
  FormBones,
  HeaderBones,
  LoadingRegion,
  RowBones,
  RuledRowBones,
  StatBones,
  TableBones,
  TextBones,
} from './SkeletonBlocks';

const PAGE = 'mx-auto w-full max-w-360 px-4 pb-24 pt-40 sm:px-8 xl:px-30';
const NARROW_PAGE = 'mx-auto w-full max-w-6xl px-4 pb-24 pt-40 sm:px-6';
const ARTICLE = 'mx-auto w-full max-w-4xl px-4 pb-24 pt-28 sm:px-6';

function TitleBones({ intro = false }: Readonly<{ intro?: boolean }>) {
  return (
    <div className="mb-12">
      <SkeletonBone className="h-10 w-3/4 max-w-lg rounded-xl md:h-14" />
      {intro && <SkeletonBone className="mt-6 h-4 w-full max-w-xl rounded-lg" />}
    </div>
  );
}

function TitledPage({
  children,
  intro,
  className = PAGE,
}: Readonly<{ children: ReactNode; intro?: boolean; className?: string }>) {
  return (
    <LoadingRegion className={className}>
      <TitleBones intro={intro} />
      {children}
    </LoadingRegion>
  );
}

/** Sign-in family: title on the left, form on the right. */
export function AuthSkeleton({ fields = 2 }: Readonly<{ fields?: number }>) {
  return (
    <LoadingRegion className={`${PAGE_WIDTH} pb-20 pt-32 md:pt-44 lg:pb-36 lg:pt-52`}>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,36.5rem)] lg:gap-x-12">
        <div>
          <SkeletonBone className="h-14 w-4/5 max-w-lg rounded-xl lg:h-20" />
          <SkeletonBone className="mt-6 h-5 w-3/5 max-w-sm rounded-lg" />
        </div>
        <div className="border-white/8 xl:pl-25 max-lg:border-t max-lg:pt-10 lg:border-l lg:pl-12">
          <FormBones fields={fields} />
        </div>
      </div>
    </LoadingRegion>
  );
}

/** 404: the big number on the left, the message on the right. */
export function NotFoundSkeleton() {
  return (
    <LoadingRegion className={`${PAGE_WIDTH} pb-20 pt-32 lg:pb-32 lg:pt-52`}>
      <div className="grid items-end gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-16">
        <SkeletonBone className="h-40 w-full rounded-3xl lg:h-72" />
        <div>
          <SkeletonBone className="h-24 w-full rounded-xl" />
          <SkeletonBone className="mt-6 h-16 w-full rounded-xl" />
          <SkeletonBone className="mt-8 h-12 w-52 rounded-xl" />
        </div>
      </div>
    </LoadingRegion>
  );
}

/** Centred notice: 404, maintenance, verification. */
export function NoticeSkeleton() {
  return (
    <LoadingRegion className="mx-auto w-full max-w-2xl px-4 pb-24 pt-52">
      <SkeletonBone className="mx-auto size-24 rounded-3xl" />
      <SkeletonBone className="mx-auto mt-8 h-10 w-3/5 rounded-xl" />
      <SkeletonBone className="mx-auto mt-5 h-4 w-4/5 rounded-lg" />
      <SkeletonBone className="mx-auto mt-10 h-12 w-48 rounded-xl" />
    </LoadingRegion>
  );
}

export function ProfileSkeleton() {
  return (
    <LoadingRegion>
      <SkeletonBone className="h-87 w-full" />
      <div className="max-w-300 mx-auto -mt-24 mb-16 flex w-full items-end gap-8 px-6 max-md:flex-col max-md:items-center">
        <SkeletonBone className="size-45 shrink-0 rounded-full" />
        <div className="w-full max-w-sm pb-5">
          <SkeletonBone className="h-10 w-3/4 rounded-xl max-md:mx-auto" />
          <SkeletonBone className="mt-4 h-5 w-1/3 rounded-lg max-md:mx-auto" />
        </div>
      </div>
      <div className="max-w-300 min-[56.25rem]:grid-cols-[350px_1fr] mx-auto mb-40 grid w-full gap-8 px-6">
        <SkeletonBone className="h-112 rounded-3xl" />
        <div className="space-y-8">
          <SkeletonBone className="h-44 rounded-3xl" />
          <RowBones count={3} />
        </div>
      </div>
    </LoadingRegion>
  );
}

export function AccountSkeleton() {
  return (
    <LoadingRegion className="min-h-screen bg-[#080808] pb-16 pt-28">
      <div className="max-w-350 mx-auto px-6 lg:flex lg:gap-10">
        <div className="w-75 shrink-0 self-start rounded-3xl border border-white/10 p-6 max-lg:hidden">
          <SkeletonBone className="mx-auto size-20 rounded-full" />
          <SkeletonBone className="mx-auto mt-5 h-6 w-3/5 rounded-lg" />
          <SkeletonBone className="mx-auto mt-3 h-4 w-4/5 rounded-md" />
          <div className="mt-10 space-y-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <SkeletonBone key={i} className="h-11 w-full rounded-xl" />
            ))}
          </div>
        </div>
        <div className="mt-8 min-w-0 flex-1 space-y-8 lg:mt-0">
          <SkeletonBone className="h-10 w-64 rounded-xl" />
          <StatBones />
          <SkeletonBone className="h-80 rounded-3xl" />
        </div>
      </div>
    </LoadingRegion>
  );
}

export function GachaSkeleton() {
  return (
    <LoadingRegion className={`${PAGE_WIDTH} lg:px-28! xl:px-36! pb-32 pt-28 md:pt-32`}>
      <SkeletonBone className="h-14 w-72 max-w-full rounded-xl" />
      <SkeletonBone className="mt-4 h-5 w-full max-w-lg rounded-lg" />
      <div className="mt-8 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:gap-6">
        <SkeletonBone className="h-72 rounded-3xl md:h-auto" />
        <div className="space-y-4">
          <SkeletonBone className="h-28 rounded-2xl" />
          <SkeletonBone className="h-90 rounded-3xl" />
          <SkeletonBone className="h-16 rounded-xl" />
        </div>
      </div>
    </LoadingRegion>
  );
}

export function AdminSkeleton({ label }: Readonly<{ label?: string }>) {
  return (
    <LoadingRegion label={label} className="lg:pl-65 min-h-dvh bg-[#080808]">
      <div className="w-65 fixed inset-y-0 left-0 space-y-3 border-r border-white/10 p-5 max-lg:hidden">
        <SkeletonBone className="mb-8 h-8 w-36 rounded-lg" />
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <SkeletonBone key={i} className="h-10 w-full rounded-xl" />
        ))}
      </div>
      <div className="flex h-20 items-center justify-between border-b border-white/10 px-8">
        <SkeletonBone className="h-7 w-44 rounded-lg" />
        <SkeletonBone className="h-10 w-32 rounded-xl" />
      </div>
      <div className="space-y-8 p-8">
        <StatBones />
        <TableBones />
      </div>
    </LoadingRegion>
  );
}

export function ForumSkeleton() {
  return (
    <LoadingRegion>
      <HeaderBones intro />
      <div className="border-white/8 border-b">
        <div className={`${PAGE_WIDTH} grid gap-12 py-14 md:py-20 lg:grid-cols-2`}>
          {[1, 2].map((i) => (
            <div key={i} className="border-white/8 border-l pl-6">
              <SkeletonBone className="mb-6 h-4 w-40 rounded-md" />
              <SkeletonBone className="h-7 w-4/5 rounded-lg" />
              <SkeletonBone className="mt-4 h-4 w-full rounded-lg" />
              <SkeletonBone className="mt-3 h-4 w-3/5 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
      <div className={`${PAGE_WIDTH} py-14 md:pb-32 md:pt-20`}>
        <RuledRowBones count={4} figures={2} />
      </div>
    </LoadingRegion>
  );
}

export function ForumCategorySkeleton() {
  return (
    <LoadingRegion>
      <HeaderBones actions={2} />
      <div className={`${PAGE_WIDTH} py-14 md:pb-32 md:pt-24`}>
        <RuledRowBones count={5} figures={2} />
      </div>
    </LoadingRegion>
  );
}

export function ForumThreadSkeleton({ label }: Readonly<{ label?: string }>) {
  return (
    <LoadingRegion label={label} className="max-w-225 mx-auto w-full px-8 pb-16 pt-32">
      <SkeletonBone className="mb-10 h-5 w-32 rounded-lg" />
      <div className="mb-8 rounded-2xl border border-white/10 p-8">
        <SkeletonBone className="mb-8 h-10 w-4/5 rounded-xl" />
        <TextBones />
      </div>
      <RowBones count={3} />
    </LoadingRegion>
  );
}

export function CreateThreadSkeleton() {
  return (
    <TitledPage>
      <div className="max-w-200 mx-auto rounded-2xl border border-white/10 p-8">
        <FormBones fields={3} />
      </div>
    </TitledPage>
  );
}

export function SupportSkeleton() {
  return (
    <LoadingRegion>
      <HeaderBones intro actions={2} />
      <div className={`${PAGE_WIDTH} ${ASIDE_GRID} md:pt-18 py-10 md:pb-36`}>
        <SkeletonBone className="h-5 w-32 rounded-lg" />
        <RuledRowBones count={3} />
      </div>
    </LoadingRegion>
  );
}

export function TicketSkeleton() {
  return (
    <LoadingRegion className="max-w-300 mx-auto w-full px-6 pb-16 pt-24">
      <SkeletonBone className="h-9 w-2/5 rounded-xl" />
      <div className="mt-8 space-y-6 rounded-2xl border border-white/10 p-6">
        <SkeletonBone className="h-20 w-3/5 rounded-2xl" />
        <SkeletonBone className="ml-auto h-16 w-1/2 rounded-2xl" />
        <SkeletonBone className="h-24 w-2/3 rounded-2xl" />
        <SkeletonBone className="h-14 w-full rounded-xl" />
      </div>
    </LoadingRegion>
  );
}

export function ArticleSkeleton({ image = false }: Readonly<{ image?: boolean }>) {
  return (
    <LoadingRegion className={ARTICLE}>
      <SkeletonBone className="mb-8 h-4 w-36 rounded-md" />
      <SkeletonBone className="h-11 w-4/5 rounded-xl" />
      <SkeletonBone className="mt-5 h-4 w-48 rounded-md" />
      {image && <SkeletonBone className="max-h-115 mt-10 aspect-video w-full rounded-3xl" />}
      <div className="mt-10 rounded-3xl border border-white/10 p-6 sm:p-10">
        <TextBones lines={9} />
      </div>
    </LoadingRegion>
  );
}

/** Body of the wiki; the page keeps its own header and sidebar. */
export function WikiMainSkeleton({
  isArticle,
  label,
}: Readonly<{ isArticle: boolean; label?: string }>) {
  return (
    <LoadingRegion label={label}>
      {isArticle ? (
        <>
          <SkeletonBone className="h-115 w-full rounded-2xl" />
          <div className="mt-12">
            <TextBones lines={8} />
          </div>
        </>
      ) : (
        <>
          <div className="mb-18 grid gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="border-l border-white/10 px-5">
                <SkeletonBone className="h-14 w-24 rounded-xl" />
                <SkeletonBone className="mt-5 h-6 w-4/5 rounded-lg" />
                <SkeletonBone className="mt-3 h-4 w-full rounded-lg" />
              </div>
            ))}
          </div>
          <SkeletonBone className="mb-8 h-12 w-3/5 rounded-xl" />
          <RuledRowBones count={6} />
        </>
      )}
    </LoadingRegion>
  );
}

export function WikiTreeSkeleton() {
  return (
    <LoadingRegion>
      <SkeletonBone className="mb-8 h-12 w-full rounded-xl" />
      <div className="space-y-4">
        {[1, 2, 3, 4, 5, 6, 7].map((i) => (
          <SkeletonBone key={i} className="h-6 w-4/5 rounded-lg" />
        ))}
      </div>
    </LoadingRegion>
  );
}

export function WikiSkeleton() {
  return (
    <div className={PAGE}>
      <LoadingRegion>
        <TitleBones intro />
      </LoadingRegion>
      <div className="grid gap-16 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:gap-6">
        <WikiTreeSkeleton />
        <WikiMainSkeleton isArticle={false} />
      </div>
    </div>
  );
}

export function LauncherSkeleton() {
  return (
    <LoadingRegion className={`${PAGE_WIDTH} pb-20 pt-32 md:pt-48`}>
      <div className="mb-24 grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-20">
        <div>
          <SkeletonBone className="h-4 w-40 rounded-lg" />
          <SkeletonBone className="mt-7 h-56 w-full rounded-2xl" />
          <SkeletonBone className="mt-8 h-12 w-full rounded-lg" />
          <SkeletonBone className="mt-8 h-12 w-56 rounded-xl" />
        </div>
        <SkeletonBone className="aspect-8/5 w-full rounded-2xl" />
      </div>
      <CardBones />
    </LoadingRegion>
  );
}

export function VoteSkeleton() {
  return (
    <TitledPage intro className={NARROW_PAGE}>
      <CardBones count={2} className="mx-auto max-w-xl" />
    </TitledPage>
  );
}

export function RankingRowsSkeleton() {
  return (
    <LoadingRegion>
      <div className="mb-10 grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <SkeletonBone key={i} className="h-72 rounded-3xl" />
        ))}
      </div>
      <TableBones />
    </LoadingRegion>
  );
}

export function RankingsSkeleton() {
  return (
    <div className={NARROW_PAGE}>
      <LoadingRegion>
        <TitleBones intro />
      </LoadingRegion>
      <RankingRowsSkeleton />
    </div>
  );
}

export function MapSkeleton() {
  return (
    <LoadingRegion>
      <HeaderBones intro />
      <div className={`${PAGE_WIDTH} ${ASIDE_GRID} py-14 md:py-20`}>
        <SkeletonBone className="size-14 rounded-xl" />
        <SkeletonBone className="h-16 rounded-2xl" />
      </div>
    </LoadingRegion>
  );
}

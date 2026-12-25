import { useParams, Link } from 'react-router';
import { ArrowLeft, ArrowRight, Clock, MessageSquare, Pen, Pin, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PageHeader from '../components/Layout/PageHeader';
import {
  ACTION_PRIMARY,
  ASIDE_GRID,
  EYEBROW,
  PAGE_WIDTH,
  TEXT_LINK,
} from '../components/Layout/pageStyles';
import { LoadingRegion, RuledRowBones } from '../components/Skeletons/SkeletonBlocks';
import LoadError from '../components/UI/LoadError';
import { useQuery } from '@tanstack/react-query';
import { formatDate } from '../utils/date';
import { useSEO } from '../hooks/useSEO';

interface ThreadSummary {
  id: string | number;
  title: string;
  author: string;
  replies: number;
  views: number;
  lastActivity: string;
  pinned: boolean;
  tag: string | null;
  slug?: string;
}

interface NewsResponse {
  id: string | number;
  title: string;
  replies?: number;
  views?: number;
  created_at: string;
  category: string | null;
  status: string;
  slug?: string;
}

interface ThreadResponse {
  id: string | number;
  title: string;
  author_name?: string;
  reply_count?: number;
  views?: number;
  created_at: string;
  pinned?: boolean;
  slug?: string;
}

const NEWS_CATEGORY_ID = '1';
const FORUM_CREATE_PATH = '/forum/create';

const CATEGORY_SLUGS: Record<string, number> = {
  announcements: 1,
  general: 2,
  support: 3,
  'off-topic': 4,
};

const CATEGORY_TRANSLATION_KEYS: Record<string, string> = {
  announcements: 'announcements',
  '1': 'announcements',
  news: 'announcements',
  general: 'general',
  '2': 'general',
  support: 'support',
  '3': 'support',
  'off-topic': 'offtopic',
  '4': 'offtopic',
};

function resolveCategoryId(slug?: string): string | number | null {
  if (!slug) return null;
  return CATEGORY_SLUGS[slug] ?? slug;
}

function resolveCategoryKey(slug: string | undefined): string {
  const translationKey = slug ? CATEGORY_TRANSLATION_KEYS[slug] : undefined;
  return `forum_page.categories.${translationKey ?? 'general'}`;
}

function mapNewsToThreadSummary(n: NewsResponse): ThreadSummary {
  return {
    id: n.id,
    title: n.title,
    author: 'Staff',
    replies: n.replies ?? 0,
    views: n.views ?? 0,
    lastActivity: formatDate(n.created_at),
    pinned: true,
    tag: 'NEWS',
    slug: n.slug ?? `news-${n.id}`,
  };
}

function mapThreadToSummary(t: ThreadResponse): ThreadSummary {
  return {
    id: t.id,
    title: t.title,
    author: t.author_name ?? 'Aventurero',
    replies: t.reply_count ?? 0,
    views: t.views ?? 0,
    lastActivity: formatDate(t.created_at),
    pinned: t.pinned || false,
    tag: null,
    slug: t.slug,
  };
}

async function fetchNewsThreads(apiUrl: string): Promise<ThreadSummary[]> {
  const res = await fetch(`${apiUrl}/news`);
  if (!res.ok) {
    throw new Error('Failed to fetch news');
  }
  const data: unknown = await res.json();
  if (!Array.isArray(data)) {
    return [];
  }

  return (data as NewsResponse[]).reduce<ThreadSummary[]>((acc, newsItem) => {
    if (newsItem.status === 'Published') {
      acc.push(mapNewsToThreadSummary(newsItem));
    }
    return acc;
  }, []);
}

async function fetchCategoryThreads(
  apiUrl: string,
  categoryId: string | number,
): Promise<ThreadSummary[]> {
  const res = await fetch(`${apiUrl}/forum/category/${categoryId}`);
  if (!res.ok) {
    throw new Error('Failed to fetch threads');
  }
  const data: unknown = await res.json();
  if (!Array.isArray(data)) {
    return [];
  }

  return (data as ThreadResponse[]).map(mapThreadToSummary);
}

interface CategoryActionsProps {
  readonly isNewsCategory: boolean;
}

function CategoryActions({ isNewsCategory }: Readonly<CategoryActionsProps>) {
  const { t } = useTranslation();

  return (
    <>
      <Link to="/forum" className={TEXT_LINK}>
        <ArrowLeft className="size-4" aria-hidden="true" /> {t('forum_category.back_link')}
      </Link>
      {!isNewsCategory && (
        <Link to={FORUM_CREATE_PATH} className={ACTION_PRIMARY}>
          <Pen className="size-4" aria-hidden="true" /> {t('forum_category.new_thread')}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </>
  );
}

function CategoryLoadingState() {
  const { t } = useTranslation();

  return (
    <LoadingRegion label={t('forum_category.loading')}>
      <RuledRowBones count={5} figures={2} />
    </LoadingRegion>
  );
}

interface EmptyThreadsStateProps {
  readonly isNewsCategory: boolean;
}

function EmptyThreadsState({ isNewsCategory }: Readonly<EmptyThreadsStateProps>) {
  const { t } = useTranslation();

  return (
    <output aria-live="polite" className={`${ASIDE_GRID} items-start`}>
      <MessageSquare className="size-7 text-gray-400" aria-hidden="true" />
      <div>
        <p className="text-[clamp(1.5rem,1.1rem+1.8vw,2.5rem)]/tight font-extrabold italic tracking-[-0.03em] text-white">
          {t('forum_category.no_threads')}
        </p>
        {!isNewsCategory && (
          <Link to={FORUM_CREATE_PATH} className={`${TEXT_LINK} text-(--accent)! mt-4`}>
            {t('forum_category.be_first')}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </output>
  );
}

interface ThreadRowProps {
  readonly thread: ThreadSummary;
  readonly isNewsCategory: boolean;
}

function ThreadRow({ thread, isNewsCategory }: Readonly<ThreadRowProps>) {
  const { t } = useTranslation();
  const threadTargetId = thread.slug ?? thread.id;
  const threadUrl = isNewsCategory
    ? `/forum/thread/news/${threadTargetId}`
    : `/forum/thread/topic/${threadTargetId}`;

  const Icon = thread.pinned ? Pin : MessageSquare;

  return (
    <li className="border-white/8 border-b">
      <Link
        to={threadUrl}
        className="hover:bg-white/3 focus-visible:outline-(--accent) group flex items-center gap-8 rounded-xl py-7 no-underline transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-6"
      >
        <div className="min-w-0 grow">
          <div className="flex items-center gap-3.5">
            <Icon
              className={`size-5 shrink-0 ${thread.pinned ? 'text-(--accent)' : 'text-gray-400'}`}
              aria-hidden="true"
            />
            <h2 className="group-hover:text-(--accent) min-w-0 truncate text-xl font-extrabold tracking-tight text-white transition-colors sm:text-2xl">
              {thread.title}
            </h2>
            {thread.tag && (
              <span className={`${EYEBROW} text-(--accent) shrink-0`}>{thread.tag}</span>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-gray-400">
            <span className="flex items-center gap-2">
              <User className="size-4" aria-hidden="true" /> {thread.author}
            </span>
            <span className="flex items-center gap-2 tabular-nums">
              <Clock className="size-4" aria-hidden="true" /> {thread.lastActivity}
            </span>
          </div>
        </div>

        <div className="hidden shrink-0 gap-8 sm:flex">
          {[
            [thread.replies, t('forum_category.replies')],
            [thread.views, t('forum_category.views')],
          ].map(([value, label]) => (
            <div key={label}>
              <div className="text-3xl font-extrabold tabular-nums tracking-tight text-white">
                {value}
              </div>
              <div className={`${EYEBROW} mt-1.5 text-gray-400`}>{label}</div>
            </div>
          ))}
        </div>
      </Link>
    </li>
  );
}

export default function ForumCategory() {
  const { id: slug } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const API_URL = import.meta.env.VITE_API_URL || '/api';

  const categoryId = resolveCategoryId(slug);
  const categoryKey = resolveCategoryKey(slug);
  const categoryTitle = t(`${categoryKey}.title`);
  const isNewsCategory = String(categoryId) === NEWS_CATEGORY_ID;

  useSEO({
    title: t('seo.forum_title', { title: categoryTitle }),
    description: t('seo.forum_desc', { title: categoryTitle }),
    canonical: slug
      ? `https://crystaltidessmp.net/forum/category/${encodeURIComponent(slug)}`
      : 'https://crystaltidessmp.net/forum',
  });

  const {
    data: threads = [],
    isLoading: loading,
    isError,
    refetch,
  } = useQuery<ThreadSummary[]>({
    queryKey: ['forumCategoryThreads', categoryId, isNewsCategory, API_URL],
    queryFn: async () => {
      if (!categoryId) return [];
      return isNewsCategory ? fetchNewsThreads(API_URL) : fetchCategoryThreads(API_URL, categoryId);
    },
    enabled: Boolean(categoryId),
    staleTime: 30_000,
  });

  return (
    <div>
      <PageHeader title={categoryTitle} accent={t(`${categoryKey}.title_accent`)}>
        <CategoryActions isNewsCategory={isNewsCategory} />
      </PageHeader>

      <div className={`${PAGE_WIDTH} py-14 md:pb-32 md:pt-24`}>
        {loading && <CategoryLoadingState />}

        {isError && (
          <LoadError message={t('forum_category.load_error')} onRetry={() => void refetch()} />
        )}

        {!loading && !isError && threads.length === 0 && (
          <EmptyThreadsState isNewsCategory={isNewsCategory} />
        )}

        {!loading && threads.length > 0 && (
          <ul className="border-white/8 border-t">
            {threads.map((thread) => (
              <ThreadRow key={thread.id} thread={thread} isNewsCategory={isNewsCategory} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

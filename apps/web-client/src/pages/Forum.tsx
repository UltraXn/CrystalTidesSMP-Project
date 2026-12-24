import React, { useMemo, type ReactNode } from 'react';
import {
  MessageSquare,
  Megaphone,
  Wrench,
  Coffee,
  User,
  Clock,
  Flame,
  ArrowRight,
  BarChart3,
} from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { SkeletonBone } from '../components/Home/skeletons/SkeletonParts';
import PageHeader from '../components/Layout/PageHeader';
import { EYEBROW, PAGE_WIDTH, TEXT_LINK } from '../components/Layout/pageStyles';
import { LoadingRegion } from '../components/Skeletons/SkeletonBlocks';
import { useSEO } from '../hooks/useSEO';

interface PollOption {
  id: string | number;
  label: string;
  label_en?: string;
  percent: number;
}

interface Poll {
  question: string;
  question_en?: string;
  options: PollOption[];
}

interface CategoryLastPost {
  user: string;
  date: string;
}

interface Category {
  id: number;
  slug: string;
  translationKey: string;
  icon: React.ReactElement;
  topics: number;
  posts: number;
  lastPost: CategoryLastPost;
}

interface NewsItem {
  id: string | number;
  title: string;
  title_en?: string;
  image: string;
  content: string;
  content_en?: string;
  status: string;
  slug?: string;
}

interface CategoryStat {
  id: number;
  topics: number;
  posts: number;
  lastPost: CategoryLastPost;
}

const LANG_EN = 'en';
/** What the API sends as date for a category without posts. */
const NO_DATE = '-';
const DEFAULT_PLACEHOLDER_IMAGE = '/img/placeholder.webp';

const SEO_CONFIG = {
  title: 'Foro Oficial de la Comunidad',
  description:
    'Participa en los debates, comparte tus construcciones e historias y conéctate con los jugadores en el foro de CrystalTides SMP.',
  keywords: 'foro minecraft, comunidad smp, debate minecraft, historias minecraft, foro espanol',
  canonical: 'https://crystaltidessmp.net/forum',
} as const;

const INITIAL_CATEGORIES: Category[] = [
  {
    id: 1,
    slug: 'announcements',
    translationKey: 'announcements',
    icon: <Megaphone />,
    topics: 0,
    posts: 0,
    lastPost: { user: '-', date: '-' },
  },
  {
    id: 2,
    slug: 'general',
    translationKey: 'general',
    icon: <MessageSquare />,
    topics: 0,
    posts: 0,
    lastPost: { user: '-', date: '-' },
  },
  {
    id: 3,
    slug: 'support',
    translationKey: 'support',
    icon: <Wrench />,
    topics: 0,
    posts: 0,
    lastPost: { user: '-', date: '-' },
  },
  {
    id: 4,
    slug: 'off-topic',
    translationKey: 'offtopic',
    icon: <Coffee />,
    topics: 0,
    posts: 0,
    lastPost: { user: '-', date: '-' },
  },
];

function getLocalizedText(language: string, defaultText: string, englishText?: string): string {
  if (language === LANG_EN && englishText) {
    return englishText;
  }
  return defaultText;
}

function stripHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return doc.body.textContent ?? '';
}

async function fetchActivePoll(apiUrl: string): Promise<Poll | null> {
  const res = await fetch(`${apiUrl}/polls/active`);
  if (!res.ok) {
    throw new Error(`HTTP error ${res.status}`);
  }
  const resData = await res.json();
  const poll: Poll | ({ message?: string } & Record<string, unknown>) = resData.success
    ? resData.data
    : resData;
  if (
    poll &&
    !('message' in poll && poll.message) &&
    'options' in poll &&
    Array.isArray(poll.options) &&
    poll.options.length > 0
  ) {
    return poll as Poll;
  }
  return null;
}

async function fetchForumStats(apiUrl: string): Promise<CategoryStat[]> {
  const res = await fetch(`${apiUrl}/forum/stats`);
  if (!res.ok) {
    throw new Error(`HTTP error ${res.status}`);
  }
  return res.json();
}

async function fetchLatestNews(apiUrl: string): Promise<NewsItem | null> {
  const res = await fetch(`${apiUrl}/news`);
  if (!res.ok) {
    throw new Error(`HTTP error ${res.status}`);
  }
  const data: NewsItem[] = await res.json();
  if (!Array.isArray(data)) {
    return null;
  }
  const published = data.filter((item) => item.status === 'Published');
  return published.length > 0 ? published[0] : null;
}

interface PanelProps {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}

function Panel({ icon, label, children }: Readonly<PanelProps>) {
  return (
    <section className="border-white/8 min-w-0 border-l pl-6">
      <h2 className={`${EYEBROW} text-(--accent) [&_svg]:size-4.5 mb-6 flex items-center gap-2.5`}>
        {icon}
        {label}
      </h2>
      {children}
    </section>
  );
}

function PanelBones({ label }: Readonly<{ label?: string }>) {
  return (
    <LoadingRegion label={label}>
      <SkeletonBone className="h-7 w-4/5 rounded-lg" />
      <SkeletonBone className="mt-4 h-4 w-full rounded-lg" />
      <SkeletonBone className="mt-3 h-4 w-3/5 rounded-lg" />
    </LoadingRegion>
  );
}

function EmptyPanel({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <output aria-live="polite" className="block text-2xl/snug italic text-gray-300">
      {children}
    </output>
  );
}

function PollOptions({ poll }: Readonly<{ poll: Poll }>) {
  const { t, i18n } = useTranslation();

  return (
    <>
      <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-red-400">
        <Flame className="size-4" aria-hidden="true" /> {t('forum_page.hot')}
      </p>
      <h3 className="mb-6 text-2xl/snug font-extrabold tracking-tight text-white">
        {getLocalizedText(i18n.language, poll.question, poll.question_en)}
      </h3>
      <ul className="space-y-5">
        {poll.options.slice(0, 3).map((opt) => (
          <li key={opt.id}>
            <div className="mb-2 flex justify-between gap-4 text-base text-white">
              <span className="min-w-0 truncate">
                {getLocalizedText(i18n.language, opt.label, opt.label_en)}
              </span>
              <span className="font-bold tabular-nums">{opt.percent}%</span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-white/10">
              <div
                className="bg-(--accent) h-full rounded-full"
                style={{ width: `${opt.percent}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

interface PollCardProps {
  poll: Poll | null;
  isLoading: boolean;
}

function PollCard({ poll, isLoading }: Readonly<PollCardProps>) {
  const { t } = useTranslation();

  return (
    <Panel icon={<BarChart3 aria-hidden="true" />} label={t('forum_page.official_poll_section')}>
      {isLoading && <PanelBones />}
      {!isLoading && poll && <PollOptions poll={poll} />}
      {!isLoading && !poll && <EmptyPanel>{t('forum_page.no_active_poll')}</EmptyPanel>}
    </Panel>
  );
}

function LatestNews({ news }: Readonly<{ news: NewsItem }>) {
  const { t, i18n } = useTranslation();
  const contentText = stripHtml(
    getLocalizedText(i18n.language, news.content || '', news.content_en),
  );

  return (
    <div className="grid gap-6 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <img
        src={news.image || DEFAULT_PLACEHOLDER_IMAGE}
        alt=""
        loading="lazy"
        className="aspect-video w-full rounded-2xl object-cover sm:aspect-square"
      />
      <div className="min-w-0">
        <h3 className="wrap-anywhere text-2xl/snug font-extrabold tracking-tight text-white">
          {getLocalizedText(i18n.language, news.title, news.title_en)}
        </h3>
        <p className="mt-3 line-clamp-3 text-pretty text-base text-gray-300">{contentText}</p>
        <Link to={`/forum/thread/news/${news.slug ?? news.id}`} className={`${TEXT_LINK} mt-3`}>
          {t('forum_page.view_full')}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

interface NewsCardProps {
  news: NewsItem | null;
  isLoading: boolean;
  isError: boolean;
}

function NewsCard({ news, isLoading, isError }: Readonly<NewsCardProps>) {
  const { t } = useTranslation();
  const emptyText = isError
    ? t('forum_page.news_error', 'No se pudieron cargar las noticias.')
    : t('forum_page.no_news', 'No hay noticias recientes disponibles.');

  return (
    <Panel icon={<Megaphone aria-hidden="true" />} label={t('forum_page.news_section')}>
      {isLoading && <PanelBones label={t('forum_page.loading_news')} />}
      {!isLoading && news && <LatestNews news={news} />}
      {!isLoading && !news && <EmptyPanel>{emptyText}</EmptyPanel>}
    </Panel>
  );
}

function CategoryStatFigure({ value, label }: Readonly<{ value: number; label: string }>) {
  return (
    <div>
      <div className="text-3xl font-extrabold tabular-nums tracking-tight text-white lg:text-[2.5rem]/none">
        {value}
      </div>
      <div className={`${EYEBROW} mt-2 text-gray-400`}>{label}</div>
    </div>
  );
}

function CategoryRow({ category }: Readonly<{ category: Category }>) {
  const { t } = useTranslation();
  const hasActivity = category.lastPost.date !== NO_DATE;

  return (
    <li className="border-white/8 border-b">
      <Link
        to={`/forum/${category.slug}`}
        className="hover:bg-white/3 focus-visible:outline-(--accent) group grid items-center gap-x-10 gap-y-6 rounded-xl py-8 no-underline transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto_10rem] lg:px-11"
      >
        <div className="min-w-0">
          <h3 className="group-hover:text-(--accent) flex items-center gap-3.5 text-2xl font-extrabold tracking-tight text-white transition-colors sm:text-[1.75rem]">
            <span aria-hidden="true" className="text-(--accent) [&_svg]:size-5.5 shrink-0">
              {category.icon}
            </span>
            {t(`forum_page.categories.${category.translationKey}.title`)}
          </h3>
          <p className="mt-2 text-pretty text-base text-gray-200">
            {t(`forum_page.categories.${category.translationKey}.desc`)}
          </p>
        </div>
        <div className="flex gap-8">
          <CategoryStatFigure value={category.topics} label={t('forum_page.stats.topics')} />
          <CategoryStatFigure value={category.posts} label={t('forum_page.stats.posts')} />
        </div>
        <div className="space-y-2.5 text-[13px] text-gray-400 max-lg:hidden">
          {hasActivity ? (
            <>
              <div className="flex items-center gap-2">
                <User className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{category.lastPost.user}</span>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <Clock className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{category.lastPost.date}</span>
              </div>
            </>
          ) : (
            t('forum_page.no_activity')
          )}
        </div>
      </Link>
    </li>
  );
}

function mergeCategoryStats(
  baseCategories: Category[],
  stats: CategoryStat[] | undefined,
): Category[] {
  if (!stats || !Array.isArray(stats)) {
    return baseCategories;
  }
  return baseCategories.map((cat) => {
    const stat = stats.find((item) => item.id === cat.id);
    if (!stat) {
      return cat;
    }
    return {
      ...cat,
      topics: stat.topics,
      posts: stat.posts,
      lastPost: stat.lastPost,
    };
  });
}

export default function Forum() {
  const { t } = useTranslation();

  useSEO(SEO_CONFIG);

  const API_URL = import.meta.env.VITE_API_URL || '/api';

  const { data: activePoll = null, isLoading: loadingPoll } = useQuery<Poll | null>({
    queryKey: ['forumActivePoll'],
    queryFn: () => (API_URL ? fetchActivePoll(API_URL) : Promise.resolve(null)),
    enabled: Boolean(API_URL),
    staleTime: 30_000,
  });

  const { data: statsData } = useQuery<CategoryStat[]>({
    queryKey: ['forumStats'],
    queryFn: () => (API_URL ? fetchForumStats(API_URL) : Promise.resolve([])),
    enabled: Boolean(API_URL),
    staleTime: 30_000,
  });

  const categories = useMemo(() => {
    return mergeCategoryStats(INITIAL_CATEGORIES, statsData);
  }, [statsData]);

  const {
    data: latestNews = null,
    isLoading: loadingNews,
    isError: newsError,
  } = useQuery<NewsItem | null>({
    queryKey: ['forumLatestNews'],
    queryFn: () => (API_URL ? fetchLatestNews(API_URL) : Promise.resolve(null)),
    enabled: Boolean(API_URL),
    staleTime: 60_000,
  });

  return (
    <div>
      <PageHeader
        title={t('forum_page.title')}
        accent={t('forum_page.title_accent')}
        subtitle={t('forum_page.subtitle')}
      />

      <div className="border-white/8 border-b">
        <div className={`${PAGE_WIDTH} grid gap-12 py-14 md:py-20 lg:grid-cols-2`}>
          <PollCard poll={activePoll} isLoading={loadingPoll} />
          <NewsCard news={latestNews} isLoading={loadingNews} isError={newsError} />
        </div>
      </div>

      <div className={`${PAGE_WIDTH} py-14 md:pb-32 md:pt-20`}>
        <ul className="border-white/8 border-t">
          {categories.map((cat) => (
            <CategoryRow key={cat.id} category={cat} />
          ))}
        </ul>
      </div>
    </div>
  );
}

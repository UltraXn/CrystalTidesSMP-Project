import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calendar, ArrowRight, Tag, Heart, Swords, Settings, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import Section from '../components/Layout/Section';
import { useTranslation } from 'react-i18next';
import { m as motion, AnimatePresence } from 'framer-motion';
import { Skeleton } from 'boneyard-js/react';
import { useSEO } from '../hooks/useSEO';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabaseClient';

export interface Article {
  id: string | number;
  title: string;
  image?: string;
  category: string;
  created_at: string;
  content?: string;
  excerpt?: string;
  status?: string;
  slug?: string;
  title_en?: string;
  content_en?: string;
  likes_count?: number;
}

interface Particle {
  id: number;
  x: number;
  y: number;
  emoji: string;
  rotate: number;
}

const CONSTANTS = {
  CATEGORY_ALL: 'Todos',
  STATUS_PUBLISHED: 'Published',
  DEFAULT_API_URL: '/api',
  PARTICLE_DISMISS_DELAY_MS: 800,
  MAX_DISPLAYED_ARTICLES: 4,
} as const;

const DEFAULT_FALLBACK_NEWS: Article[] = [
  {
    id: 'fallback-1',
    title: 'Lanzamiento Oficial de CrystalTides SMP 1.21.1',
    category: 'Anuncio',
    created_at: new Date().toISOString(),
    content:
      'Bienvenido a CrystalTides SMP. Explora un mundo místico repleto de bossing, biomas abisales, mecánicas personalizadas y una comunidad vibrante.',
    image:
      'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80',
  },
];

function CategoryFallbackIcon({ category, size }: Readonly<{ category: string; size: number }>) {
  if (category === 'Evento') return <Sparkles size={size} aria-hidden="true" />;
  if (category === 'Sistema') return <Settings size={size} aria-hidden="true" />;
  return <Swords size={size} aria-hidden="true" />;
}

function resolveArticleTitle(article: Article, isEn: boolean): string {
  if (isEn && article.title_en) {
    return article.title_en;
  }
  return article.title;
}

function resolveArticleContent(article: Article, isEn: boolean, fallbackText: string): string {
  if (isEn && article.content_en) {
    return article.content_en;
  }
  return article.content ?? article.excerpt ?? fallbackText;
}

function getArticleThreadUrl(article: Article): string {
  return `/news/${encodeURIComponent(String(article.slug ?? article.id))}`;
}

function formatArticleDate(dateString: string, isEn: boolean): string {
  return new Date(dateString).toLocaleDateString(isEn ? 'en-US' : 'es-ES', { timeZone: 'UTC' });
}

function generateLikeParticles(): Particle[] {
  const timestamp = Date.now();
  const offsets = [
    { x: -30, y: -45, rot: -30, emoji: '💎' },
    { x: 30, y: -50, rot: 25, emoji: '✨' },
    { x: -15, y: -65, rot: -10, emoji: '💙' },
    { x: 15, y: -60, rot: 15, emoji: '👑' },
    { x: -40, y: -35, rot: -45, emoji: '✨' },
    { x: 40, y: -40, rot: 40, emoji: '💎' },
  ];
  return offsets.map((o, index) => ({
    id: timestamp + index,
    x: o.x,
    y: o.y,
    emoji: o.emoji,
    rotate: o.rot,
  }));
}

function extractNewsCategories(articles: Article[]): string[] {
  const uniqueCategories = new Set(articles.map((item) => item.category));
  return [CONSTANTS.CATEGORY_ALL, ...Array.from(uniqueCategories)];
}

function filterNewsByCategory(articles: Article[], selectedCategory: string): Article[] {
  const matched =
    selectedCategory === CONSTANTS.CATEGORY_ALL
      ? articles
      : articles.filter((item) => item.category === selectedCategory);
  return matched.slice(0, CONSTANTS.MAX_DISPLAYED_ARTICLES);
}

async function fetchPublishedNews(apiUrl: string): Promise<Article[]> {
  try {
    const res = await fetch(`${apiUrl}/news`);
    if (!res.ok) return DEFAULT_FALLBACK_NEWS;
    const data: unknown = await res.json();
    if (!Array.isArray(data)) return DEFAULT_FALLBACK_NEWS;
    const published = (data as Article[]).filter((n) => n.status === CONSTANTS.STATUS_PUBLISHED);
    return published.length > 0 ? published : DEFAULT_FALLBACK_NEWS;
  } catch {
    return DEFAULT_FALLBACK_NEWS;
  }
}

interface LikeButtonProps {
  articleId: string | number;
  initialLikes?: number;
  initialIsLiked?: boolean;
}

const LikeButton = ({ articleId, initialLikes = 0, initialIsLiked = false }: LikeButtonProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isFallback = String(articleId).startsWith('fallback');
  const [likes, setLikes] = useState<number>(initialLikes);
  const [prevInitialLikes, setPrevInitialLikes] = useState<number>(initialLikes);
  const [isLiked, setIsLiked] = useState<boolean>(initialIsLiked);
  const [prevInitialIsLiked, setPrevInitialIsLiked] = useState<boolean>(initialIsLiked);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  if (initialLikes !== prevInitialLikes) {
    setPrevInitialLikes(initialLikes);
    setLikes(initialLikes);
  }

  if (initialIsLiked !== prevInitialIsLiked) {
    setPrevInitialIsLiked(initialIsLiked);
    setIsLiked(initialIsLiked);
  }

  if (isFallback) {
    return null;
  }

  const handleLike = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    if (isLiked || loading) return;

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      navigate('/login');
      return;
    }

    setLoading(true);
    try {
      const apiUrl = import.meta.env.VITE_API_URL || CONSTANTS.DEFAULT_API_URL;
      const res = await fetch(`${apiUrl}/news/${articleId}/like`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (!res.ok) return;

      const data = (await res.json()) as { success: boolean; liked: boolean; likes_count: number };
      if (data.success) {
        setIsLiked(data.liked);
        setLikes(data.likes_count);
        if (data.liked) {
          setParticles(generateLikeParticles());
          setTimeout(() => setParticles([]), CONSTANTS.PARTICLE_DISMISS_DELAY_MS);
        }
      }
    } catch {
      // Non-blocking network error
    } finally {
      setLoading(false);
    }
  };

  const buttonStyleClass = isLiked
    ? 'bg-(--accent)/25 text-(--accent) border-(--accent)/50 shadow-(--accent)/10 shadow-lg'
    : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white';

  return (
    <div className="relative inline-block">
      <button
        aria-label={isLiked ? t('blog.liked_aria', 'Ya te gusta') : t('blog.like_aria', 'Dar me gusta')}
        aria-pressed={isLiked}
        data-testid="like-button"
        type="button"
        disabled={loading || isLiked}
        onClick={handleLike}
        className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-xs font-black tabular-nums transition-colors active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) disabled:cursor-default ${buttonStyleClass} ${loading ? 'opacity-70' : ''}`}
      >
        <Heart
          size={14}
          aria-hidden="true"
          className={isLiked ? 'fill-current text-(--accent)' : 'text-slate-300'}
        />
        <span>{likes}</span>
      </button>

      <AnimatePresence>
        {particles.map((particle) => (
          <motion.span
            key={particle.id}
            aria-hidden="true"
            initial={{ opacity: 1, scale: 0.6, x: 0, y: 0 }}
            animate={{
              opacity: 0,
              scale: [1, 1.3, 0.7],
              x: particle.x,
              y: particle.y,
              rotate: particle.rotate,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="pointer-events-none absolute left-1/2 top-0 z-50 -ml-2 text-sm"
          >
            {particle.emoji}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
};

// Featured News Card - Spans 2 Columns
const FeaturedNewsCard = ({ article, isLiked }: { article: Article; isLiked?: boolean }) => {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language.startsWith('en');

  const title = resolveArticleTitle(article, isEn);
  const content = resolveArticleContent(article, isEn, t('blog.empty'));

  return (
    <article className="rounded-4xl hover:border-(--accent)/40 hover:shadow-(--accent)/10 group flex h-full min-w-0 flex-col overflow-hidden border border-white/15 bg-black/45 backdrop-blur-xl transition-colors duration-500 hover:bg-white/5 hover:shadow-2xl">
      <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-white/5">
        {article.image ? (
          <img
            src={article.image}
            alt={title}
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-1000 group-hover:scale-105"
          />
        ) : (
          <div className="text-slate-400 opacity-30 transition-opacity group-hover:opacity-50">
            <CategoryFallbackIcon category={article.category} size={84} />
          </div>
        )}
        <div className="text-(--accent) absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/15 bg-black/85 px-4 py-2 text-[11px] font-black uppercase tracking-widest backdrop-blur-md sm:left-6 sm:top-6">
          <Tag size={12} aria-hidden="true" /> {article.category}
        </div>
      </div>

      <div className="flex grow flex-col gap-5 p-6 sm:p-8 md:p-10">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300 tabular-nums">
          <Calendar size={13} aria-hidden="true" /> {formatArticleDate(article.created_at, isEn)}
        </div>

        <h3 className="group-hover:text-(--accent) text-2xl/tight font-black tracking-tight text-white text-balance transition-colors sm:text-3xl md:text-4xl">
          {title}
        </h3>

        <p className="line-clamp-3 grow text-base/relaxed font-medium text-slate-300 text-pretty">
          {content}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <Link
            to={getArticleThreadUrl(article)}
            className="text-(--accent) group/link inline-flex min-h-10 items-center gap-2 rounded-lg px-1 text-sm font-black uppercase tracking-widest transition-colors hover:translate-x-1 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
          >
            {t('blog.read_more')}
            <ArrowRight
              aria-hidden="true"
              className="transition-transform group-hover/link:translate-x-1"
            />
          </Link>

          <LikeButton
            articleId={article.id}
            initialLikes={article.likes_count ?? 0}
            initialIsLiked={isLiked}
          />
        </div>
      </div>
    </article>
  );
};

// Compact News Card for Right Column
const CompactNewsCard = ({ article, isLiked }: { article: Article; isLiked?: boolean }) => {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language.startsWith('en');

  const title = resolveArticleTitle(article, isEn);

  return (
    <article className="hover:border-(--accent)/40 hover:shadow-(--accent)/5 group flex min-w-0 flex-col gap-5 overflow-hidden rounded-3xl border border-white/15 bg-black/45 p-5 backdrop-blur-xl transition-colors duration-500 hover:bg-white/5 hover:shadow-xl sm:flex-row sm:p-6">
      <div className="relative flex h-32 w-full shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/5 sm:w-32">
        {article.image ? (
          <img
            src={article.image}
            alt={title}
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-700 group-hover:scale-110"
          />
        ) : (
          <div className="text-slate-400 opacity-35 transition-opacity group-hover:opacity-60">
            <CategoryFallbackIcon category={article.category} size={36} />
          </div>
        )}
      </div>

      <div className="flex min-w-0 grow flex-col justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300 tabular-nums">
              <Calendar size={11} aria-hidden="true" /> {formatArticleDate(article.created_at, isEn)}
            </span>
            <span className="text-(--accent) text-[11px] font-black uppercase tracking-wider">
              {article.category}
            </span>
          </div>

          <h3 className="group-hover:text-(--accent) text-lg/snug font-black text-white text-balance transition-colors">
            {title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={getArticleThreadUrl(article)}
            className="text-(--accent) group/link inline-flex min-h-10 items-center gap-1.5 rounded-lg px-1 text-xs font-black uppercase tracking-widest transition-colors hover:translate-x-1 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
          >
            {t('blog.read_more')}
            <ArrowRight
              size={14}
              aria-hidden="true"
              className="transition-transform group-hover/link:translate-x-1"
            />
          </Link>

          <LikeButton
            articleId={article.id}
            initialLikes={article.likes_count ?? 0}
            initialIsLiked={isLiked}
          />
        </div>
      </div>
    </article>
  );
};

// Category Filter Bar Component
interface CategoryFilterBarProps {
  categories: string[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

const CategoryFilterBar = ({
  categories,
  selectedCategory,
  onSelectCategory,
}: Readonly<CategoryFilterBarProps>) => {
  const { t } = useTranslation();

  return (
    <div
      className="mb-12 flex flex-wrap justify-center gap-3"
      role="group"
      aria-label={t('blog.filter_by_category', 'Filtrar noticias por categoría')}
    >
      {categories.map((category) => {
        const isSelected = selectedCategory === category;
        const buttonClasses = isSelected
          ? 'text-black border-(--accent)'
          : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white';

        return (
          <button
            type="button"
            key={category}
            aria-pressed={isSelected}
            onClick={() => onSelectCategory(category)}
            className={`relative min-h-10 cursor-pointer rounded-full border px-6 py-2.5 text-xs font-black uppercase tracking-widest transition-colors active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent) ${buttonClasses}`}
          >
            <span className="relative z-10">{category}</span>
            {isSelected && (
              <motion.div
                layoutId="activeBlogCategory"
                className="bg-(--accent) absolute inset-0 rounded-full"
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
};

// Skeleton Placeholder Fallback
const BlogSkeletonFallback = () => (
  <div className="min-h-87.5 grid grid-cols-1 gap-8 lg:grid-cols-3">
    <div className="h-95 flex animate-pulse flex-col justify-between rounded-3xl border border-white/10 bg-white/5 p-8 lg:col-span-2">
      <div className="flex items-center gap-3">
        <div className="h-6 w-20 rounded-full bg-white/10" />
        <div className="h-4 w-28 rounded-sm bg-white/5" />
      </div>
      <div className="flex flex-col gap-3">
        <div className="h-8 w-3/4 rounded-lg bg-white/10" />
        <div className="h-5 w-1/2 rounded-lg bg-white/5" />
      </div>
    </div>

    <div className="flex flex-col gap-6">
      {[1, 2].map((i) => (
        <div
          key={`blog-skeleton-item-${i}`}
          className="h-43.75 flex animate-pulse flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-5"
        >
          <div className="h-5 w-16 rounded-full bg-white/10" />
          <div className="h-6 w-4/5 rounded-sm bg-white/10" />
          <div className="h-4 w-24 rounded-sm bg-white/5" />
        </div>
      ))}
    </div>
  </div>
);

// Empty State View
const BlogEmptyState = () => {
  const { t } = useTranslation();
  return (
    <div className="bg-white/2 flex flex-col items-center justify-center gap-6 rounded-3xl border border-white/15 py-20 backdrop-blur-xl">
      <Tag size={48} aria-hidden="true" className="text-slate-400" />
      <div className="text-center">
        <h3 className="mb-2 text-xl font-black text-white text-balance">{t('blog.no_news')}</h3>
        <p className="font-medium text-slate-300 text-pretty">{t('blog.stay_tuned')}</p>
      </div>
    </div>
  );
};

export default function Blog({ embedded = false }: Readonly<{ embedded?: boolean }> = {}) {
  const { t } = useTranslation();
  const [selectedCategory, setSelectedCategory] = useState<string>(CONSTANTS.CATEGORY_ALL);

  useSEO({
    title: 'Noticias y Notas de Parche Java 1.21+ | CrystalTides SMP',
    description:
      'Entérate de las últimas novedades, parches, eventos y actualizaciones del servidor CrystalTides SMP Java 1.21+.',
    keywords:
      'noticias minecraft, parches smp, actualizaciones servidor minecraft, eventos minecraft',
    canonical: 'https://crystaltidessmp.net/news',
    enabled: !embedded,
  });

  const apiUrl = import.meta.env.VITE_API_URL || CONSTANTS.DEFAULT_API_URL;
  const { user } = useAuth();

  const { data: news = DEFAULT_FALLBACK_NEWS, isLoading: loading } = useQuery<Article[]>({
    queryKey: ['blogPublishedNews'],
    queryFn: () => fetchPublishedNews(apiUrl),
    staleTime: 60_000,
  });

  const { data: likedIds = [] } = useQuery<number[]>({
    queryKey: ['myLikedNews', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) return [];
      const res = await fetch(`${apiUrl}/news/likes/mine`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { liked_ids?: number[] };
      return data.liked_ids ?? [];
    },
    enabled: Boolean(user),
    staleTime: 60_000,
  });

  const likedSet = useMemo(() => new Set<number>(likedIds), [likedIds]);

  const categories = useMemo(() => extractNewsCategories(news), [news]);

  const filteredNews = useMemo(
    () => filterNewsByCategory(news, selectedCategory),
    [news, selectedCategory],
  );

  const featuredArticle = filteredNews[0];
  const otherArticles = filteredNews.slice(1);

  return (
    <Section title={t('blog.title')}>
      {!loading && categories.length > 1 && (
        <CategoryFilterBar
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />
      )}

      <Skeleton
        name="blog-news-grid"
        loading={loading}
        fallback={<BlogSkeletonFallback />}
        animate="shimmer"
        color="#1a1a2e"
        darkColor="#0f0f1a"
      >
        {filteredNews.length > 0 ? (
          <div className="min-h-87.5 grid grid-cols-1 gap-8 lg:grid-cols-3">
            {featuredArticle && (
              <div className="min-w-0 lg:col-span-2">
                <FeaturedNewsCard
                  article={featuredArticle}
                  isLiked={likedSet.has(Number(featuredArticle.id))}
                />
              </div>
            )}

            {otherArticles.length > 0 ? (
              <div className="flex min-w-0 flex-col gap-6">
                {otherArticles.map((article) => (
                  <CompactNewsCard
                    key={article.id}
                    article={article}
                    isLiked={likedSet.has(Number(article.id))}
                  />
                ))}
              </div>
            ) : (
              featuredArticle && (
                <div className="rounded-4xl flex items-center justify-center border border-white/15 bg-black/30 p-8 text-center text-sm italic text-slate-300">
                  {t('blog.no_more_in_category', 'No hay más artículos en esta categoría')}
                </div>
              )
            )}
          </div>
        ) : (
          <BlogEmptyState />
        )}
      </Skeleton>

      <div className="mt-16 text-center">
        <Link
          to="/forum/announcements"
          className="hover:bg-(--accent) inline-flex min-h-11 items-center rounded-full bg-white px-10 py-4 text-sm font-black uppercase tracking-widest text-black shadow-xl shadow-black/50 transition-colors hover:scale-105 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
        >
          {t('blog.view_all')}
        </Link>
      </div>
    </Section>
  );
}

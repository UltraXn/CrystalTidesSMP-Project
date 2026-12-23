import { useParams, Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Calendar, Tag, Eye, MessageSquare } from 'lucide-react';
import MarkdownRenderer from '../components/UI/MarkdownRenderer';
import Loader from '../components/UI/Loader';
import { useSEO } from '../hooks/useSEO';
import { API_URL } from '../utils/apiConfig';

interface NewsDetail {
  id: string | number;
  title: string;
  title_en?: string;
  content: string;
  content_en?: string;
  category?: string;
  image?: string;
  slug?: string;
  views?: number;
  created_at: string;
  author_name?: string;
}

async function fetchNewsArticle(slug: string): Promise<NewsDetail | null> {
  const res = await fetch(`${API_URL}/news/${encodeURIComponent(slug)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('News unavailable');
  const data = (await res.json()) as NewsDetail | { data?: NewsDetail };
  if ('data' in data && data.data) return data.data;
  return data as NewsDetail;
}

function getLocalizedTitle(
  article: NewsDetail | null | undefined,
  isEn: boolean,
  fallback: string,
): string {
  if (!article) return fallback;
  return isEn && article.title_en ? article.title_en : article.title;
}

function getLocalizedContent(article: NewsDetail | null | undefined, isEn: boolean): string {
  if (!article) return '';
  return isEn && article.content_en ? article.content_en : article.content;
}

function buildNewsJsonLd(
  article: NewsDetail,
  title: string,
  canonicalUrl: string,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: title,
    datePublished: article.created_at,
    image: article.image ? [article.image] : ['https://crystaltidessmp.net/images/og-default.jpg'],
    author: {
      '@type': 'Organization',
      name: article.author_name || 'CrystalTides SMP Staff',
    },
    publisher: {
      '@type': 'Organization',
      name: 'CrystalTides SMP',
      logo: {
        '@type': 'ImageObject',
        url: 'https://crystaltidessmp.net/images/ui/logo.webp',
      },
    },
    mainEntityOfPage: canonicalUrl,
  };
}

function NewsArticleNotFound() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-3xl flex-col items-center justify-center px-6 pb-20 pt-28 text-center">
      <h1 className="text-3xl font-black text-white">
        {t('news_article.not_found_title', 'Noticia no encontrada')}
      </h1>
      <p className="mt-3 text-gray-400">
        {t('news_article.not_found_desc', 'El artículo que buscas no existe o fue retirado.')}
      </p>
      <Link
        to="/news"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#89d9d1] px-5 py-2.5 text-xs font-black uppercase tracking-widest text-black no-underline transition-colors hover:bg-[#72cac2]"
      >
        <ArrowLeft size={16} />
        {t('news_article.back_to_news', 'Volver a Noticias')}
      </Link>
    </div>
  );
}

export default function NewsArticle() {
  const { slug } = useParams<{ slug: string }>();
  const { t, i18n } = useTranslation();
  const isEn = i18n.language.startsWith('en');

  const {
    data: article,
    isLoading,
    isError,
    refetch,
  } = useQuery<NewsDetail | null>({
    queryKey: ['newsArticle', slug],
    queryFn: () => (slug ? fetchNewsArticle(slug) : Promise.resolve(null)),
    enabled: Boolean(slug),
    staleTime: 60_000,
  });

  const notFoundTitle = t('news_article.not_found_title', 'Noticia no encontrada');
  const localizedTitle = getLocalizedTitle(
    article,
    isEn,
    article === null ? notFoundTitle : t('news_article.title'),
  );
  const localizedContent = getLocalizedContent(article, isEn);
  const canonicalSlug = article?.slug ?? slug ?? '';
  const canonicalUrl = canonicalSlug
    ? `https://crystaltidessmp.net/news/${encodeURIComponent(canonicalSlug)}`
    : 'https://crystaltidessmp.net/news';

  useSEO({
    title: `${localizedTitle} | CrystalTides SMP`,
    description: localizedContent
      ? localizedContent.replace(/[#*_`>[\]]/g, '').slice(0, 155)
      : t(
          'news_article.default_desc',
          'Noticias y parches oficiales de CrystalTides SMP Java {{serverVersion}}.',
        ),
    canonical: canonicalUrl,
    ogType: 'article',
    ogImage: article?.image,
    noindex: article === null,
    jsonLd: article ? buildNewsJsonLd(article, localizedTitle, canonicalUrl) : undefined,
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center pt-24">
        <Loader />
      </div>
    );
  }

  if (isError && !article) {
    return (
      <div role="alert" className="mx-auto min-h-[70vh] max-w-3xl px-6 pt-28 text-center">
        <h1 className="text-2xl font-bold">{t('news_article.error')}</h1>
        <button
          type="button"
          className="mt-4 min-h-11 px-4 underline"
          onClick={() => void refetch()}
        >
          {t('common.retry')}
        </button>
      </div>
    );
  }
  if (!article) {
    return <NewsArticleNotFound />;
  }

  const formattedDate = new Date(article.created_at).toLocaleDateString(isEn ? 'en-US' : 'es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

  return (
    <article className="mx-auto w-full max-w-4xl px-4 pb-24 pt-28 sm:px-6">
      <Link
        to="/news"
        className="mb-8 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gray-400 no-underline transition-colors hover:text-[#89d9d1]"
      >
        <ArrowLeft size={14} />
        {t('news_article.back_to_news', 'Volver a Noticias')}
      </Link>

      <header className="mb-8 space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-xs font-bold uppercase tracking-widest text-gray-400">
          {article.category && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#89d9d1]/30 bg-[#89d9d1]/10 px-3 py-1 text-[#89d9d1]">
              <Tag size={12} />
              {article.category}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <Calendar size={12} />
            {formattedDate}
          </span>
          {typeof article.views === 'number' && (
            <span className="inline-flex items-center gap-1.5">
              <Eye size={12} />
              {article.views}
            </span>
          )}
        </div>

        <h1 className="text-3xl/tight font-black tracking-tight text-white sm:text-5xl">
          {localizedTitle}
        </h1>
      </header>

      {article.image && (
        <div className="mb-10 overflow-hidden rounded-3xl border border-white/10 bg-black/40">
          <img
            src={article.image}
            alt={localizedTitle}
            className="aspect-video max-h-[460px] w-full object-cover"
          />
        </div>
      )}

      <div className="rounded-3xl border border-white/10 bg-black/40 p-6 backdrop-blur-xl sm:p-10">
        <MarkdownRenderer content={localizedContent} />
      </div>

      <div className="bg-white/3 mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 p-5">
        <p className="text-sm text-gray-300">
          {t(
            'news_article.discuss_prompt',
            '¿Quieres comentar esta actualización con la comunidad?',
          )}
        </p>
        <Link
          to={`/forum/thread/news/${encodeURIComponent(canonicalSlug)}`}
          className="inline-flex items-center gap-2 rounded-xl border border-[#89d9d1]/40 bg-[#89d9d1]/15 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-[#89d9d1] no-underline transition-colors hover:bg-[#89d9d1]/25"
        >
          <MessageSquare size={15} />
          {t('news_article.open_forum_thread', 'Ver hilo en el Foro')}
        </Link>
      </div>
    </article>
  );
}

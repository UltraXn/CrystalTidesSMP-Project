import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { WikiArticle } from '../../services/wikiService';
import { getWikiCategoryLabel } from './wikiCategories';

interface WikiArticleToolbarProps {
  currentArticle: WikiArticle | null;
  prevArticle: WikiArticle | null;
  nextArticle: WikiArticle | null;
}

const NEIGHBOUR_LINK =
  'hover:text-(--accent) focus-visible:outline-(--accent) inline-flex min-h-11 items-center gap-2.5 text-sm font-semibold text-white underline decoration-white/40 underline-offset-8 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2';

const shortTitle = (article: WikiArticle) => article.title.split('(')[0].trim();

export default function WikiArticleToolbar({
  currentArticle,
  prevArticle,
  nextArticle,
}: Readonly<WikiArticleToolbarProps>) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-start justify-between gap-3 md:flex-row md:items-center">
      <nav
        aria-label={t('wiki.article.breadcrumb', 'Ruta de navegación')}
        className="flex flex-wrap items-center gap-x-3 text-[13px] text-gray-300"
      >
        <Link
          to="/wiki"
          className="focus-visible:outline-(--accent) inline-flex min-h-11 items-center transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Wiki
        </Link>
        {currentArticle && (
          <>
            <span aria-hidden="true">/</span>
            <span>{getWikiCategoryLabel(t, currentArticle.category)}</span>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="text-(--accent)">
              {currentArticle.title}
            </span>
          </>
        )}
      </nav>

      <div className="flex flex-wrap items-center gap-x-8">
        {prevArticle && (
          <Link to={`/wiki/${prevArticle.slug}`} rel="prev" className={NEIGHBOUR_LINK}>
            <ArrowLeft size={16} aria-hidden="true" />
            {shortTitle(prevArticle)}
          </Link>
        )}
        {nextArticle && (
          <Link to={`/wiki/${nextArticle.slug}`} rel="next" className={NEIGHBOUR_LINK}>
            {shortTitle(nextArticle)}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}

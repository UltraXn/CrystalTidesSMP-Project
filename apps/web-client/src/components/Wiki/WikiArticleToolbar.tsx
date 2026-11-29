import { Link } from 'react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { WikiArticle } from '../../services/wikiService';

interface WikiArticleToolbarProps {
  currentArticle: WikiArticle | null;
  prevArticle: WikiArticle | null;
  nextArticle: WikiArticle | null;
}

export default function WikiArticleToolbar({
  currentArticle,
  prevArticle,
  nextArticle,
}: Readonly<WikiArticleToolbarProps>) {
  return (
    <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-3.5 shadow-md sm:flex-row sm:items-center">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-neutral-300">
        <Link
          to="/wiki"
          className="focus-visible:outline-(--accent) inline-flex min-h-10 items-center rounded-lg px-2 font-medium transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Wiki
        </Link>
        <ChevronRight size={12} aria-hidden="true" />
        <span className="font-medium capitalize text-neutral-200">
          {currentArticle?.category?.replaceAll('_', ' ') ?? 'General'}
        </span>
        <ChevronRight size={12} aria-hidden="true" />
        <span className="max-w-65 truncate font-bold text-white">{currentArticle?.title}</span>
      </nav>

      {/* Previous & Next Article Switchers */}
      <div className="flex items-center gap-2 self-end text-xs font-semibold sm:self-auto">
        {prevArticle && (
          <Link
            to={`/wiki/${prevArticle.slug}`}
            className="focus-visible:outline-(--accent) flex min-h-11 items-center gap-1.5 rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-neutral-200 transition-colors hover:bg-neutral-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
            title={prevArticle.title}
          >
            <ChevronLeft size={13} aria-hidden="true" />
            <span className="max-w-32.5 truncate">{prevArticle.title.split('(')[0].trim()}</span>
          </Link>
        )}
        {nextArticle && (
          <Link
            to={`/wiki/${nextArticle.slug}`}
            className="focus-visible:outline-(--accent) flex min-h-11 items-center gap-1.5 rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-neutral-200 transition-colors hover:bg-neutral-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
            title={nextArticle.title}
          >
            <span className="max-w-32.5 truncate">{nextArticle.title.split('(')[0].trim()}</span>
            <ChevronRight size={13} aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}

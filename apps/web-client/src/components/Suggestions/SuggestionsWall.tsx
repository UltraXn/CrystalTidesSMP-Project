import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadingRegion, RowBones } from '../Skeletons/SkeletonBlocks';
import LoadError from '../UI/LoadError';
import SuggestionCard from './SuggestionCard';
import type { SuggestionItem } from './types';

const PAGE_SIZE = 4;

interface SuggestionsWallProps {
  /** Undefined while there is no answer yet. */
  suggestions: SuggestionItem[] | undefined;
  failed: boolean;
  onRetry: () => void;
}

export default function SuggestionsWall({
  suggestions,
  failed,
  onRetry,
}: Readonly<SuggestionsWallProps>) {
  const { t } = useTranslation();
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  return (
    <div className="min-w-0">
      <div className="mb-6 flex items-center gap-3">
        <h3 className="text-balance text-2xl font-extrabold tracking-tight text-white sm:text-[34px]/tight">
          {t('suggestions.recent_title', 'Sugerencias Recientes')}
        </h3>
      </div>

      {failed && <LoadError message={t('suggestions.load_error')} onRetry={onRetry} />}

      {!failed && !suggestions && (
        <LoadingRegion>
          <RowBones count={3} />
        </LoadingRegion>
      )}

      {suggestions?.length === 0 && (
        <p className="text-pretty border-y border-white/10 py-8 text-base text-slate-300">
          {t('suggestions.empty')}
        </p>
      )}

      <div className="flex flex-col gap-6">
        {suggestions?.slice(0, visibleCount).map((item) => (
          <SuggestionCard key={item.id} item={item} />
        ))}
      </div>

      {suggestions && suggestions.length > visibleCount && (
        <button
          type="button"
          onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
          className="focus-visible:outline-(--accent) mt-6 inline-flex min-h-12 cursor-pointer items-center rounded-xl border border-white/35 px-6 text-[15px] font-semibold text-white transition-colors hover:border-white hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t('suggestions.show_more', 'Ver más sugerencias')}
        </button>
      )}
    </div>
  );
}

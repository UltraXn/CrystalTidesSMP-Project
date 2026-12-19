import { MessageSquare } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SuggestionCard from './SuggestionCard';
import type { SuggestionItem, VoteDirection } from './types';

interface SuggestionsWallProps {
  suggestions: SuggestionItem[];
  votedSuggestions: Record<string | number, VoteDirection>;
  onVoteSuggestion: (id: string | number, direction: VoteDirection) => void;
}

export default function SuggestionsWall({
  suggestions,
  votedSuggestions,
  onVoteSuggestion,
}: Readonly<SuggestionsWallProps>) {
  const { t } = useTranslation();

  return (
    <div className="min-w-0">
      <div className="mb-6 flex items-center gap-3">
        <div
          aria-hidden="true"
          className="bg-(--accent)/10 text-(--accent) border-(--accent)/25 flex size-12 shrink-0 items-center justify-center rounded-2xl border text-xl"
        >
          <MessageSquare />
        </div>
        <h3 className="text-2xl font-black uppercase tracking-tighter text-white text-balance sm:text-3xl">
          {t('suggestions.recent_title', 'Sugerencias Recientes')}
        </h3>
      </div>

      <div className="max-h-137.5 custom-scrollbar flex flex-col gap-6 overflow-y-auto overscroll-contain pr-2">
        {suggestions.map((item) => (
          <SuggestionCard
            key={item.id}
            item={item}
            userVote={votedSuggestions[item.id]}
            onVote={onVoteSuggestion}
          />
        ))}
      </div>
    </div>
  );
}

import { ThumbsUp, ThumbsDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { VoteDirection } from './types';

interface SuggestionVoteControlsProps {
  id: string | number;
  upvotes: number;
  downvotes: number;
  userVote?: VoteDirection;
  onVote: (id: string | number, direction: VoteDirection) => void;
}

export default function SuggestionVoteControls({
  id,
  upvotes,
  downvotes,
  userVote,
  onVote,
}: Readonly<SuggestionVoteControlsProps>) {
  const { t } = useTranslation();

  const upBtnClass =
    userVote === 'up'
      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
      : 'bg-white/5 text-slate-300 border-white/15 hover:bg-white/15 hover:text-white';

  const downBtnClass =
    userVote === 'down'
      ? 'bg-red-500/20 text-red-300 border-red-500/40'
      : 'bg-white/5 text-slate-300 border-white/15 hover:bg-white/15 hover:text-white';

  return (
    <div className="flex items-center gap-3 border-t border-white/10 pt-3">
      <button
        aria-label={t('suggestions.vote_up', 'Voto a favor')}
        aria-pressed={userVote === 'up'}
        type="button"
        onClick={() => onVote(id, 'up')}
        className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold tabular-nums transition-colors active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) sm:min-h-10 ${upBtnClass}`}
      >
        <ThumbsUp size={14} aria-hidden="true" />
        <span>{upvotes}</span>
      </button>
      <button
        aria-label={t('suggestions.vote_down', 'Voto en contra')}
        aria-pressed={userVote === 'down'}
        type="button"
        onClick={() => onVote(id, 'down')}
        className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold tabular-nums transition-colors active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) sm:min-h-10 ${downBtnClass}`}
      >
        <ThumbsDown size={14} aria-hidden="true" />
        <span>{downvotes}</span>
      </button>
    </div>
  );
}

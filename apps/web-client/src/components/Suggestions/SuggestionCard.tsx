import { formatDate } from '../../utils/date';
import { DEFAULT_AVATAR } from './constants';
import type { SuggestionItem, VoteDirection } from './types';
import SuggestionVoteControls from './SuggestionVoteControls';

interface SuggestionCardProps {
  item: SuggestionItem;
  userVote?: VoteDirection;
  onVote: (id: string | number, direction: VoteDirection) => void;
}

export default function SuggestionCard({ item, userVote, onVote }: Readonly<SuggestionCardProps>) {
  return (
    <div className="group flex min-w-0 flex-col gap-4 rounded-3xl border border-white/10 bg-black/40 p-6 transition-colors duration-300 hover:border-white/20 hover:bg-white/5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={`https://mc-heads.net/avatar/${item.nickname}/64`}
            alt={item.nickname}
            width={32}
            height={32}
            loading="lazy"
            decoding="async"
            className="size-8 shrink-0 rounded-lg border border-white/15"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = DEFAULT_AVATAR;
            }}
          />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-xs font-black text-white">{item.nickname}</span>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 tabular-nums">
              {formatDate(item.created_at)}
            </span>
          </div>
        </div>
        <span className="text-(--accent) rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider">
          {item.type}
        </span>
      </div>

      <p className="text-sm/relaxed font-medium text-slate-200 text-pretty">"{item.message}"</p>

      <SuggestionVoteControls
        id={item.id}
        upvotes={item.upvotes}
        downvotes={item.downvotes}
        userVote={userVote}
        onVote={onVote}
      />
    </div>
  );
}

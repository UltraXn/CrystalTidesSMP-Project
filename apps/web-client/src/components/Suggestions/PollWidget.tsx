import { Loader2, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Poll, PollOption } from './types';

interface PollWidgetProps {
  poll: Poll | null;
  isLoading: boolean;
  voted: boolean;
  onVote: (optionId: number) => void;
}

export default function PollWidget({ poll, isLoading, voted, onVote }: Readonly<PollWidgetProps>) {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <output className="flex flex-col items-center justify-center gap-4 rounded-[2.5rem] border border-white/15 bg-white/5 p-8 sm:p-12">
        <Loader2 className="animate-spin text-(--accent)" size={32} aria-hidden="true" />
        <p className="text-xs font-bold uppercase tracking-widest text-slate-300">
          {t('suggestions.loading_poll')}
        </p>
      </output>
    );
  }

  if (!poll) {
    return (
      <div className="flex flex-col items-center justify-center gap-6 rounded-[2.5rem] border border-white/15 bg-white/5 p-8 text-center sm:p-12">
        <AlertTriangle size={48} aria-hidden="true" className="text-amber-300/75" />
        <p className="max-w-50 text-sm/relaxed font-bold uppercase tracking-widest text-slate-300 text-pretty">
          {t('suggestions.no_active_poll')}
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-8 rounded-[2.5rem] border border-white/15 bg-white/5 p-6 backdrop-blur-xl sm:p-8 md:p-10">
      <div>
        <div className="text-(--accent) mb-4 flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em]">
          <span aria-hidden="true" className="bg-(--accent) size-1.5 animate-pulse rounded-full" />
          {poll.title}
        </div>
        <h4 className="text-2xl/tight font-black uppercase tracking-tight text-white text-balance">
          {poll.question}
        </h4>
      </div>

      <div className="flex flex-col gap-4">
        {(poll.options || []).map((option: PollOption) => {
          const widthStyle = voted ? `${option.percent}%` : '0%';
          const optionBtnClass = voted
            ? 'cursor-default border-white/15'
            : 'cursor-pointer border-white/15 hover:bg-white/10 hover:border-white/30 active:scale-[0.96]';
          const labelClass = voted ? 'text-white' : 'text-slate-200 group-hover:text-white';

          return (
            <button
              key={option.id}
              type="button"
              disabled={voted}
              className={`group relative min-h-14 w-full overflow-hidden rounded-2xl border bg-white/5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) ${optionBtnClass}`}
              onClick={() => onVote(option.id)}
            >
              <div
                aria-hidden="true"
                className="bg-linear-to-r absolute inset-y-0 left-0 from-cyan-500/35 via-blue-500/25 to-indigo-500/35 transition-[width] duration-700 ease-out"
                style={{ width: widthStyle }}
              />

              <div className="pointer-events-none relative z-10 flex min-h-14 items-center justify-between gap-3 px-5 py-3 sm:px-6">
                <span
                  className={`text-sm font-black uppercase tracking-wider transition-colors text-pretty ${labelClass}`}
                >
                  {option.label}
                </span>
                {voted && (
                  <span className="text-(--accent) shrink-0 font-mono font-bold tabular-nums">
                    {poll.totalVotes > 0 ? `${option.percent}%` : '0%'}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-4 border-t border-white/10 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-xs font-bold uppercase tracking-wider text-slate-300 tabular-nums">
          <span>
            {t('suggestions.total_votes', {
              count: poll.totalVotes,
              defaultValue: `Total: ${poll.totalVotes} votos`,
            })}
          </span>
          <span>
            {t('suggestions.closes_in', {
              time: poll.closesIn,
              defaultValue: `Cierra en: ${poll.closesIn}`,
            })}
          </span>
        </div>
        {voted && (
          <output className="block text-center text-xs font-black uppercase tracking-widest text-emerald-400">
            {t('suggestions.thanks_vote')}
          </output>
        )}
      </div>
    </div>
  );
}

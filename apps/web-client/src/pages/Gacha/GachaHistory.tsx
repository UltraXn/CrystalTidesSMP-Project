import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { History, X } from 'lucide-react';
import { LoadingRegion, RowBones } from '../../components/Skeletons/SkeletonBlocks';
import type { GachaHistoryEntry } from './types';
import { isLossReward } from './gachaDisplayUtils';
import { RARITY_COLORS } from './gachaGameUtils';
import { rarityName, rewardName } from './gachaText';
import { RewardImage } from './RewardImage';

interface GachaHistoryProps {
  history: GachaHistoryEntry[];
  loading: boolean;
}

const formatTime = (dateStr: string | undefined, t: TFunction) => {
  const time = dateStr ? new Date(dateStr).getTime() : Number.NaN;
  const minutes = Math.floor((Date.now() - time) / 60000);
  if (Number.isNaN(minutes) || minutes < 1) return t('gacha.history.just_now');
  if (minutes < 60) return t('gacha.history.mins_ago', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('gacha.history.hours_ago', { count: hours });
  return t('gacha.history.days_ago', { count: Math.floor(hours / 24) });
};

function HistoryList({ history, loading }: Readonly<GachaHistoryProps>) {
  const { t } = useTranslation();

  if (loading && history.length === 0) {
    return (
      <LoadingRegion label={t('gacha.history.loading')}>
        <RowBones />
      </LoadingRegion>
    );
  }
  if (history.length === 0) {
    return <p className="py-8 text-gray-300">{t('gacha.history.empty')}</p>;
  }
  return (
    <ul className="divide-white/8 divide-y">
      {history.map((entry) => {
        const reward = {
          id: entry.reward_id ?? entry.id,
          name: entry.reward_name,
          image_url: entry.image_url,
        };
        const isLoss = isLossReward(reward);
        return (
          <li key={entry.id} className="flex min-h-16 items-center gap-4 py-2.5">
            <RewardImage reward={reward} className="size-9 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className={`block font-semibold ${isLoss ? 'text-gray-300' : 'text-white'}`}>
                {rewardName(t, reward)}
              </span>
              {!isLoss && (
                <span className="text-sm" style={{ color: RARITY_COLORS[entry.rarity] }}>
                  {rarityName(t, entry.rarity)}
                </span>
              )}
            </span>
            <span className="text-sm tabular-nums text-gray-300">
              {formatTime(entry.created_at || entry.roll_time, t)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

interface GachaHistoryDrawerProps extends GachaHistoryProps {
  isOpen: boolean;
  onToggle: () => void;
}

/** Tab on the right edge that slides the history over the page without moving anything. */
export function GachaHistoryDrawer({
  history,
  loading,
  isOpen,
  onToggle,
}: Readonly<GachaHistoryDrawerProps>) {
  const { t } = useTranslation();
  const closeRef = useRef<HTMLButtonElement>(null);
  const onToggleRef = useRef(onToggle);

  useEffect(() => {
    onToggleRef.current = onToggle;
  }, [onToggle]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const opener = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onToggleRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [isOpen]);

  return (
    <>
      {isOpen && (
        <div aria-hidden="true" onClick={onToggle} className="z-2000 fixed inset-0 bg-black/40" />
      )}
      <aside
        aria-label={t('gacha.history_title')}
        className={`z-2000 fixed inset-y-0 right-0 w-full max-w-sm transition-transform duration-300 ease-out motion-reduce:transition-none ${isOpen ? '' : 'translate-x-full'}`}
      >
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={onToggle}
          className="focus-visible:outline-(--accent) hover:text-(--accent) absolute right-full top-1/2 flex w-8 -translate-y-1/2 cursor-pointer flex-col items-center gap-3 rounded-l-2xl border border-r-0 border-white/15 bg-[#0b101c] py-5 text-sm font-semibold text-white transition-colors focus-visible:outline-2 max-sm:hidden xl:w-11"
        >
          <History className="size-4.5" aria-hidden="true" />
          <span className="[writing-mode:vertical-rl]">{t('gacha.history.tab')}</span>
        </button>
        <div
          inert={!isOpen}
          className="flex h-full flex-col border-l border-white/15 bg-[#0b101c] text-white"
        >
          <header className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight">{t('gacha.history_title')}</h2>
              <p className="mt-1 text-sm text-gray-300">{t('gacha.history.desc')}</p>
            </div>
            <button
              ref={closeRef}
              type="button"
              aria-label={t('common.close')}
              onClick={onToggle}
              className="focus-visible:outline-(--accent) -mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-gray-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </header>
          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-4">
            <HistoryList history={history} loading={loading} />
          </div>
        </div>
      </aside>
    </>
  );
}

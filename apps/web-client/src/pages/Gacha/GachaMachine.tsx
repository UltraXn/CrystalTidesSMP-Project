import React from 'react';
import { useTranslation } from 'react-i18next';
import type { GachaReward, MappedGachaResult } from './types';
import { isLossReward } from './gachaDisplayUtils';
import { REEL_ROW_HEIGHT } from './gachaGameUtils';
import { rewardName } from './gachaText';
import { RewardImage } from './RewardImage';

interface GachaMachineProps {
  reelItemsSet: (GachaReward | MappedGachaResult)[][];
  reelRefs: React.RefObject<HTMLDivElement | null>[];
  machineName: string;
}

const REEL_KEYS = ['left', 'middle', 'right'];

export const GachaMachine = React.memo(function GachaMachine({
  reelItemsSet,
  reelRefs,
  machineName,
}: Readonly<GachaMachineProps>) {
  const { t } = useTranslation();

  return (
    <section
      aria-label={t('gacha.machine_aria', { name: machineName })}
      className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0b101c]"
      style={{ height: REEL_ROW_HEIGHT * 3 }}
    >
      <div aria-hidden="true" className="grid grid-cols-3 divide-x divide-white/10">
        {reelItemsSet.map((items, reelIdx) => (
          <div key={REEL_KEYS[reelIdx]} ref={reelRefs[reelIdx]} className="min-w-0">
            {items.map((item, itemIdx) => (
              <div
                key={`${itemIdx}-${item.id}`}
                className="flex flex-col items-center justify-center gap-2.5 px-2 text-center"
                style={{ height: REEL_ROW_HEIGHT }}
              >
                <RewardImage reward={item} className="size-12 shrink-0" />
                <span
                  className={`line-clamp-2 text-xs/tight font-semibold sm:text-[13px]/tight ${isLossReward(item) ? 'text-gray-500' : 'text-white'}`}
                >
                  {rewardName(t, item)}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* The prize is the one that stops on the middle row */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid grid-rows-3">
        <div className="bg-[#0b101c]/70" />
        <div className="border-(--accent) border-y-2" />
        <div className="bg-[#0b101c]/70" />
      </div>
    </section>
  );
});

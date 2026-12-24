import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import type { GachaTier } from './types';
import type { GachaStatusResponse } from './gachaDisplayUtils';
import { CONSTANTS, formatCost } from './gachaGameUtils';

interface GachaTierSelectorProps {
  tiers: GachaTier[];
  selectedTier: GachaTier;
  setSelectedTier: (tier: GachaTier) => void;
  isOpening: boolean;
  isTierLocked: (tierId: string) => boolean;
  tierStatus: GachaStatusResponse['tiers'];
}

export function GachaTierSelector({
  tiers,
  selectedTier,
  setSelectedTier,
  isOpening,
  isTierLocked,
  tierStatus,
}: Readonly<GachaTierSelectorProps>) {
  const { t } = useTranslation();

  const priceOf = (tier: GachaTier) => {
    if (tierStatus[tier.id]?.hasFreeRoll) return t('gacha.free');
    if (tier.id === CONSTANTS.TIER_ULTRA) return t('gacha.event');
    return `${formatCost(tier.cost)} KC`;
  };

  return (
    <fieldset disabled={isOpening} className="@container min-w-0">
      <legend className="sr-only">{t('gacha.choose_machine')}</legend>
      <div className="@md:gap-2 grid grid-cols-7 gap-1.5">
        {tiers.map((tier) => {
          const isSelected = selectedTier.id === tier.id;
          return (
            <button
              type="button"
              key={tier.id}
              aria-pressed={isSelected}
              onClick={() => setSelectedTier(tier)}
              className={`focus-visible:outline-(--accent) @md:rounded-2xl @md:py-3 relative flex min-w-0 cursor-pointer flex-col items-center rounded-xl border px-0.5 py-2.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default ${isSelected ? 'border-(--accent) bg-(--accent)/10' : 'border-white/10 bg-[#0b101c] enabled:hover:border-white/30'}`}
            >
              <img
                src={tier.icon}
                alt=""
                className={`size-8 object-contain [image-rendering:pixelated] ${isTierLocked(tier.id) ? 'opacity-50' : ''}`}
              />
              <span className="@max-md:sr-only @lg:text-[13px] mt-2 text-xs font-semibold text-white">
                {t(`gacha.tiers.${tier.id}`)}
              </span>
              <span className="@max-md:sr-only mt-0.5 whitespace-nowrap text-xs tabular-nums text-gray-300">
                {priceOf(tier)}
              </span>
              {isTierLocked(tier.id) && (
                <Lock
                  className="@md:right-2 @md:top-2 @md:size-3.5 absolute right-1 top-1 size-3 text-gray-400"
                  aria-label={t('gacha.locked')}
                />
              )}
            </button>
          );
        })}
      </div>
      <p aria-hidden="true" className="@md:hidden mt-3 text-center text-sm text-gray-300">
        <strong className="text-white">{t(`gacha.tiers.${selectedTier.id}`)}</strong>
        {` · ${priceOf(selectedTier)}`}
      </p>
    </fieldset>
  );
}

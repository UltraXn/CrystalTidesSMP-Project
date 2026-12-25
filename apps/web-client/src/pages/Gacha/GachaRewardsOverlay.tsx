import { useTranslation } from 'react-i18next';
import { ACTION_PRIMARY } from '../../components/Layout/pageStyles';
import type { MappedGachaResult } from './types';
import { GachaDialog } from './GachaDialog';
import { isLossReward } from './gachaDisplayUtils';
import { RARITY_COLORS } from './gachaGameUtils';
import { rarityName, rewardName } from './gachaText';
import { RewardImage } from './RewardImage';

interface GachaRewardsOverlayProps {
  rewards: MappedGachaResult[];
  onClose: () => void;
}

/** Mount it only while there are results to show. */
export function GachaRewardsOverlay({ rewards, onClose }: Readonly<GachaRewardsOverlayProps>) {
  const { t } = useTranslation();

  const [first] = rewards;
  const isSingle = rewards.length === 1;
  const prizes = rewards.filter((reward) => !isLossReward(reward)).length;

  return (
    <GachaDialog
      titleId="gacha-reward-title"
      onClose={onClose}
      className={isSingle ? 'max-w-md' : 'max-w-2xl'}
    >
      <div className="p-6 sm:p-8">
        {isSingle ? (
          <div className="text-center">
            <RewardImage reward={first} className="mx-auto my-4 size-32" />
            {!isLossReward(first) && (
              <p className="font-semibold" style={{ color: RARITY_COLORS[first.rarity] }}>
                {rarityName(t, first.rarity)}
              </p>
            )}
            <h2 id="gacha-reward-title" className="mt-1 text-3xl font-extrabold tracking-tight">
              {rewardName(t, first)}
            </h2>
            <p className="mt-3 text-gray-300">
              {isLossReward(first)
                ? t('gacha.rewards.loss_message')
                : t('gacha.rewards.win_message')}
            </p>
          </div>
        ) : (
          <>
            <h2 id="gacha-reward-title" className="text-2xl font-extrabold tracking-tight">
              {t('gacha.rewards.bulk_title', { count: prizes, total: rewards.length })}
            </h2>
            <ul className="mt-5 grid gap-x-8 sm:grid-cols-2">
              {rewards.map((reward, index) => (
                <li
                  key={`${index}-${reward.id}`}
                  className="border-white/8 flex min-h-14 items-center gap-3 border-t py-2"
                >
                  <RewardImage reward={reward} className="size-8 shrink-0" />
                  <span className="min-w-0">
                    <span
                      className={`block text-sm font-semibold ${isLossReward(reward) ? 'text-gray-300' : ''}`}
                    >
                      {rewardName(t, reward)}
                    </span>
                    {!isLossReward(reward) && (
                      <span className="text-sm" style={{ color: RARITY_COLORS[reward.rarity] }}>
                        {rarityName(t, reward.rarity)}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <button type="button" autoFocus data-close className={`${ACTION_PRIMARY} mt-7 w-full`}>
          {t('gacha.rewards.accept')}
        </button>
      </div>
    </GachaDialog>
  );
}

import type { TFunction } from 'i18next';
import { baseRewardId, isLossReward } from './gachaDisplayUtils';

interface NamedReward {
  id: string;
  name: string;
}

/** Prize name in the current language. Unknown prizes keep the name sent by the server. */
export function rewardName(t: TFunction, reward: NamedReward): string {
  if (isLossReward(reward)) return t('gacha.no_prize');
  return t(`gacha.items.${baseRewardId(reward.id)}`, { defaultValue: reward.name });
}

export function rarityName(t: TFunction, rarity: string): string {
  return t(`gacha.rarity.${rarity}`, { defaultValue: rarity });
}

import { Gift, X } from 'lucide-react';
import { getRewardImage, isLossReward } from './gachaDisplayUtils';

interface RewardImageProps {
  reward: { id?: string; name: string; image_url?: string | null };
  className: string;
}

/** Pixel art of a prize. Decorative: the name always goes next to it. */
export function RewardImage({ reward, className }: Readonly<RewardImageProps>) {
  if (isLossReward(reward)) {
    return <X className={`text-gray-600 ${className}`} strokeWidth={1.5} aria-hidden="true" />;
  }
  const src = getRewardImage(reward.id, reward.image_url);
  if (!src) {
    return <Gift className={`text-gray-300 ${className}`} strokeWidth={1.5} aria-hidden="true" />;
  }
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={`object-contain [image-rendering:pixelated] ${className}`}
    />
  );
}

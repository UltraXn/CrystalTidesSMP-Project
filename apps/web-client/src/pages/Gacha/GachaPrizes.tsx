import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getPrizeOdds } from './gachaDisplayUtils';
import { RARITY_COLORS } from './gachaGameUtils';
import { rarityName, rewardName } from './gachaText';
import { RewardImage } from './RewardImage';

export function GachaPrizes({ tierId }: Readonly<{ tierId: string }>) {
  const { t, i18n } = useTranslation();
  const prizes = useMemo(() => getPrizeOdds(tierId), [tierId]);
  const percent = new Intl.NumberFormat(i18n.resolvedLanguage, {
    style: 'percent',
    maximumFractionDigits: 1,
  });

  return (
    <section aria-labelledby="gacha-prizes-title">
      <h2
        id="gacha-prizes-title"
        className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
      >
        {t('gacha.prizes_title', { name: t(`gacha.tiers.${tierId}`) })}
      </h2>
      <p className="mt-2 text-base text-gray-300">{t('gacha.prizes_desc')}</p>
      <ul className="border-white/8 mt-6 grid border-t md:grid-cols-2 md:gap-x-16 lg:gap-x-20">
        {prizes.map((prize) => (
          <li
            key={prize.id}
            className="border-white/8 flex min-h-16 items-center gap-4 border-b py-2.5"
          >
            <RewardImage
              reward={{ ...prize, image_url: prize.image }}
              className="size-9 shrink-0"
            />
            <span className="min-w-0 flex-1">
              <span
                className={`block font-semibold ${prize.isLoss ? 'text-gray-300' : 'text-white'}`}
              >
                {rewardName(t, prize)}
              </span>
              {!prize.isLoss && (
                <span className="text-sm" style={{ color: RARITY_COLORS[prize.rarity] }}>
                  {rarityName(t, prize.rarity)}
                </span>
              )}
            </span>
            <span className="font-semibold tabular-nums text-white">
              {percent.format(prize.pct / 100)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

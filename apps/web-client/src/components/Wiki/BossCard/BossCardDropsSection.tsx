import { useTranslation } from 'react-i18next';
import { MapPin, Award, Coins } from 'lucide-react';

interface BossCardDropsSectionProps {
  locationLabel?: string;
  location: string;
  spawnMethod?: string;
  drops?: string[];
  dropsLabel?: string;
  kcReward?: number;
  bountyLabel?: string;
}

const HEADING =
  'flex items-center gap-3 text-2xl/tight font-extrabold tracking-tight text-white sm:text-[28px]/tight';

export function BossCardDropsSection({
  locationLabel,
  location,
  spawnMethod,
  drops,
  dropsLabel,
  kcReward,
  bountyLabel,
}: Readonly<BossCardDropsSectionProps>) {
  const { t } = useTranslation();

  return (
    <>
      <section>
        <h2 className={HEADING}>
          <MapPin size={20} aria-hidden="true" className="text-(--accent) shrink-0" />
          {locationLabel ?? t('wiki.boss.location', 'Ubicación & Método de Aparición')}
        </h2>
        <div className="mt-5 space-y-3 text-pretty text-base/relaxed text-gray-200">
          <p>
            <strong className="text-white">{t('wiki.boss.habitat', 'Hábitat:')}</strong> {location}
          </p>
          {spawnMethod && (
            <p>
              <strong className="text-white">{t('wiki.boss.spawn', 'Aparición:')}</strong>{' '}
              {spawnMethod}
            </p>
          )}
        </div>
      </section>

      {drops && drops.length > 0 && (
        <section>
          <h2 className={HEADING}>
            <Award size={20} aria-hidden="true" className="text-(--accent) shrink-0" />
            {dropsLabel ?? t('wiki.boss.drops', 'Botín & Drops')}
          </h2>
          <ol className="mt-5 divide-y divide-white/10 border-y border-white/10">
            {drops.map((drop, index) => (
              <li key={drop} className="min-h-13 flex items-center gap-5 py-2 text-base text-white">
                <span aria-hidden="true" className="text-(--accent) text-[13px] tabular-nums">
                  {String(index + 1).padStart(2, '0')}
                </span>
                {drop}
              </li>
            ))}
          </ol>
        </section>
      )}

      {kcReward ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-white/10 py-5">
          <p className={HEADING}>
            <Coins size={20} aria-hidden="true" className="shrink-0 text-amber-400" />
            {bountyLabel ?? t('wiki.boss.bounty', 'Recompensa de Caza')}
          </p>
          <p className="text-3xl/none font-extrabold tabular-nums tracking-tight text-amber-400 sm:text-4xl/none">
            +{kcReward.toLocaleString()} KC
          </p>
        </div>
      ) : null}
    </>
  );
}

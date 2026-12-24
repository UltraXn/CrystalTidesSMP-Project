import { useTranslation } from 'react-i18next';

interface BossCardStatsGridProps {
  hpLabel?: string;
  damageLabel?: string;
  speedLabel?: string;
  currentHp: string;
  currentDamage: string;
  armor: string;
  speed: string;
}

export function BossCardStatsGrid({
  hpLabel,
  damageLabel,
  speedLabel,
  currentHp,
  currentDamage,
  armor,
  speed,
}: Readonly<BossCardStatsGridProps>) {
  const { t } = useTranslation();
  const stats = [
    { id: 'hp', label: hpLabel ?? t('wiki.boss.hp', 'Salud'), value: currentHp },
    { id: 'damage', label: damageLabel ?? t('wiki.boss.damage', 'Ataque'), value: currentDamage },
    { id: 'armor', label: t('wiki.boss.armor', 'Armadura'), value: armor },
    { id: 'speed', label: speedLabel ?? t('wiki.boss.speed', 'Velocidad'), value: speed },
  ];

  return (
    <dl className="divide-y divide-white/10 border-y border-white/10">
      {stats.map((stat) => (
        <div key={stat.id} className="py-4">
          <dt className="text-xs font-medium uppercase tracking-wider text-gray-300">
            {stat.label}
          </dt>
          <dd className="mt-1.5 text-pretty text-xl/snug font-bold tabular-nums tracking-tight text-white">
            {stat.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

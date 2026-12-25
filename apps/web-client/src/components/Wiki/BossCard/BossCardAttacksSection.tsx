import { useTranslation } from 'react-i18next';
import { Swords } from 'lucide-react';
import { BossAttack } from './defaultBossData';

interface BossCardAttacksSectionProps {
  attacks: BossAttack[];
  selectedAttack: BossAttack | null;
  onTriggerAttack: (attack: BossAttack) => void;
}

export function BossCardAttacksSection({
  attacks,
  selectedAttack,
  onTriggerAttack,
}: Readonly<BossCardAttacksSectionProps>) {
  const { t } = useTranslation();
  if (!attacks || attacks.length === 0) return null;

  return (
    <section>
      <h2 className="flex items-center gap-3 text-2xl/tight font-extrabold tracking-tight text-white sm:text-[28px]/tight">
        <Swords size={20} aria-hidden="true" className="text-(--accent) shrink-0" />
        {t('wiki.boss.attacks', 'Habilidades & Animaciones 3D')}
      </h2>
      <p className="mt-2 text-sm text-gray-300">
        {t('wiki.boss.attacks_hint', 'Elige una habilidad para verla en el modelo 3D.')}
      </p>

      <div className="mt-5 divide-y divide-white/10 border-y border-white/10">
        {attacks.map((attack) => {
          const isSelected = selectedAttack?.name === attack.name;
          return (
            <button
              key={attack.name}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onTriggerAttack(attack)}
              className={`focus-visible:outline-(--accent) min-h-13 flex w-full cursor-pointer items-center gap-3 py-2 text-left text-base font-medium transition-[color,padding] duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 ${
                isSelected ? 'text-(--accent) pl-3.5' : 'hover:text-(--accent) text-white'
              }`}
            >
              <Swords size={16} aria-hidden="true" className="shrink-0" />
              <span className="min-w-0 flex-1">{attack.name}</span>
              {attack.type && (
                <span
                  className={`text-xs uppercase ${isSelected ? 'font-semibold' : 'text-gray-300'}`}
                >
                  {attack.type}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {selectedAttack && (
        <div className="bg-(--surface-medium) mt-6 rounded-3xl border border-white/15 p-5">
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[17px] font-semibold text-white">{selectedAttack.name}</span>
            <span className="text-(--accent) text-xs font-semibold uppercase">
              {selectedAttack.type}
            </span>
            <span className="text-xs font-medium tabular-nums text-white">
              {selectedAttack.damage}
            </span>
          </p>
          <p className="mt-3 text-pretty text-[15px]/relaxed text-gray-200">
            {selectedAttack.description}
          </p>
        </div>
      )}
    </section>
  );
}

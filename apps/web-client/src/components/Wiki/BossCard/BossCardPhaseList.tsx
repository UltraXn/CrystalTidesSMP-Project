import { useTranslation } from 'react-i18next';
import type { BossPhaseData } from './defaultBossData';

interface BossCardPhaseListProps {
  phases: BossPhaseData[];
  selectedPhase: number;
  onSwitchPhase: (phaseNum: number) => void;
}

export function BossCardPhaseList({
  phases,
  selectedPhase,
  onSwitchPhase,
}: Readonly<BossCardPhaseListProps>) {
  const { t } = useTranslation();
  if (phases.length < 2) return null;

  return (
    <div role="group" aria-label={t('wiki.boss.phases', 'Fases')} className="flex flex-col">
      {phases.map((phase) => {
        const isSelected = selectedPhase === phase.phase_number;
        return (
          <button
            type="button"
            key={phase.phase_number}
            aria-pressed={isSelected}
            onClick={() => onSwitchPhase(phase.phase_number)}
            className={`focus-visible:outline-(--accent) min-h-17 flex cursor-pointer items-center justify-between gap-4 border-b px-3.5 py-3 text-left text-sm/snug font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 ${
              isSelected
                ? 'bg-(--accent)/18 text-(--accent) rounded-xl border-transparent'
                : 'border-white/10 text-gray-200 hover:bg-white/5 hover:text-white'
            }`}
          >
            <span>
              {phase.phase_name ||
                t('wiki.boss.phase', {
                  number: phase.phase_number,
                  defaultValue: 'Fase {{number}}',
                })}
            </span>
            {phase.hp && !phase.phase_name?.includes(phase.hp) && (
              <span className="shrink-0 text-xs font-medium tabular-nums">{phase.hp}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

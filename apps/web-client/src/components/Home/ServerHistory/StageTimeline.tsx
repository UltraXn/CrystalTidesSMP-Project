import { useTranslation } from 'react-i18next';
import { STAGE_SCENES } from './stageScenes';
import type { Stage } from './types';

interface StageTimelineProps {
  stages: Stage[];
  activeIndex: number;
  onSelect: (index: number) => void;
}

/** Years of the stages: a rail on the right on desktop, a segmented bar on top on mobile. */
export function StageTimeline({ stages, activeIndex, onSelect }: Readonly<StageTimelineProps>) {
  const { t } = useTranslation();
  const progress = activeIndex / (stages.length - 1);

  return (
    <nav
      aria-label={t('history_section.stages_nav')}
      className="xl:right-30 pointer-events-auto absolute max-sm:inset-x-4 max-sm:top-20 sm:right-8 sm:top-1/2 sm:-translate-y-1/2"
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-5 right-0 w-0.5 bg-white/25 max-sm:hidden"
      >
        <span
          className="bg-(--accent) absolute inset-0 origin-top transition-transform duration-500 ease-out"
          style={{ transform: `scaleY(${progress})` }}
        />
      </span>
      <ol className="flex max-sm:gap-1.5 sm:h-80 sm:flex-col sm:justify-between">
        {stages.map((stage, index) => {
          const isActive = index === activeIndex;
          return (
            <li key={stage.id} className="max-sm:flex-1">
              <button
                type="button"
                aria-current={isActive ? 'step' : undefined}
                aria-label={`${STAGE_SCENES[stage.id].year}: ${stage.title}`}
                onClick={() => onSelect(index)}
                className="focus-visible:outline-(--accent) flex h-10 w-full cursor-pointer items-center justify-end focus-visible:outline-2 sm:pr-5"
              >
                <span
                  aria-hidden="true"
                  className={`h-[3px] w-full rounded-full transition-colors sm:hidden ${index <= activeIndex ? 'bg-(--accent)' : 'bg-white/30'}`}
                />
                <span
                  className={`origin-right transition-[color,transform] duration-300 max-sm:hidden ${isActive ? 'text-(--accent) scale-125 font-extrabold' : 'font-medium text-white hover:text-gray-300'}`}
                >
                  {STAGE_SCENES[stage.id].year}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

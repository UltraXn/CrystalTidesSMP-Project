import type { Stage } from './types';

interface StageSelectionTabsProps {
  stages: Stage[];
  activeStageId: number;
  onSelectStage?: (id: number) => void;
  onSelect?: (id: number) => void;
}

export function StageSelectionTabs({
  stages,
  activeStageId,
  onSelectStage,
  onSelect,
}: Readonly<StageSelectionTabsProps>) {
  const handleSelect = onSelectStage ?? onSelect;

  return (
    <div className="mb-10 grid grid-cols-1 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
      {stages.map((stg) => {
        const isSelected = activeStageId === stg.id;
        const IconComponent = stg.icon;

        let iconContent = null;
        if (stg.imageSrc) {
          iconContent = (
            <img
              src={stg.imageSrc}
              alt=""
              aria-hidden="true"
              width={20}
              height={20}
              className="size-5 object-contain"
            />
          );
        } else if (IconComponent) {
          iconContent = <IconComponent aria-hidden="true" className="size-5" />;
        }

        return (
          <button
            key={stg.id}
            type="button"
            aria-pressed={isSelected}
            aria-label={`${stg.stageName}: ${stg.title}`}
            onClick={() => handleSelect?.(stg.id)}
            className={`focus-visible:outline-(--accent) group flex cursor-pointer flex-col items-start border-l-2 py-1 pl-6 pr-4 text-left transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 ${
              isSelected ? 'border-(--accent)' : 'border-white/10 hover:border-white/40'
            }`}
          >
            <span
              className={`text-xs font-semibold uppercase tracking-wider ${isSelected ? 'text-(--accent)' : 'text-gray-300'}`}
            >
              {stg.stageName}
            </span>
            <span className="mb-4 mt-1.5 text-[34px]/none font-extrabold tabular-nums tracking-[-0.03em] text-white xl:text-[40px]/none">
              {stg.year}
            </span>
            <span className="flex items-start gap-2.5">
              <span className="text-(--accent) mt-0.5 shrink-0">{iconContent}</span>
              <h4 className="wrap-break-word text-lg/snug font-semibold text-white">{stg.title}</h4>
            </span>
            <p className="wrap-break-word mt-2.5 text-sm/relaxed text-gray-300">{stg.subtitle}</p>
          </button>
        );
      })}
    </div>
  );
}

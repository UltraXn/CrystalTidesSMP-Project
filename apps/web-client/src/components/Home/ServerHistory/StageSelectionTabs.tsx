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
    <div className="relative mb-8 overflow-hidden rounded-3xl border border-white/10 bg-[#0b0c10]/90 px-4 py-6 shadow-2xl backdrop-blur-2xl sm:mb-10">
      <div className="bg-linear-to-r pointer-events-none absolute inset-x-10 top-1/2 h-0.5 -translate-y-1/2 rounded-full from-[#168c80]/40 via-[#89d9d1]/60 to-[#168c80]/40 opacity-40" />

      <div className="relative z-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stages.map((stg) => {
          const isSelected = activeStageId === stg.id;
          const IconComponent = stg.icon;

          let iconStyleClass = 'bg-white/5 border-white/15 text-slate-300';
          if (isSelected) {
            if (stg.id === 1) {
              iconStyleClass =
                'bg-[#9146ff]/20 border-[#9146ff]/50 text-[#c49aff] shadow-[0_0_12px_rgba(145,70,255,0.4)]';
            } else {
              iconStyleClass = 'bg-[#89d9d1]/20 border-[#89d9d1]/40 text-[#89d9d1]';
            }
          }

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
            const extraStyle =
              isSelected && stg.id === 1
                ? 'text-[#c49aff] drop-shadow-[0_0_8px_rgba(145,70,255,0.8)]'
                : '';
            iconContent = <IconComponent aria-hidden="true" className={`size-5 ${extraStyle}`} />;
          }

          const dotClass = isSelected
            ? 'bg-[#89d9d1] animate-pulse shadow-[0_0_8px_#89d9d1]'
            : 'bg-slate-600 opacity-50';

          return (
            <button
              key={stg.id}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${stg.stageName}: ${stg.title}`}
              onClick={() => handleSelect?.(stg.id)}
              className={`group relative flex min-h-11 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left transition-colors duration-300 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) ${
                isSelected
                  ? 'border-[#89d9d1] bg-black/90 shadow-[0_0_25px_rgba(137,217,209,0.25)]'
                  : 'border-white/15 bg-[#0a0d14]/75 hover:border-white/30 hover:bg-black/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="rounded-md border px-2 py-0.5 text-xs font-black uppercase tracking-wider"
                  style={{
                    color: stg.accentColor,
                    backgroundColor: `${stg.accentColor}15`,
                    borderColor: `${stg.accentColor}40`,
                  }}
                >
                  {stg.stageName}
                </span>
                <span className="font-mono text-xs font-black text-slate-300 tabular-nums">
                  {stg.year}
                </span>
              </div>

              <div className="my-2 flex items-start gap-3">
                <div
                  className={`mt-0.5 flex shrink-0 items-center justify-center rounded-xl border p-2 transition-transform group-hover:scale-110 ${iconStyleClass}`}
                >
                  {iconContent}
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="wrap-break-word text-xs/snug font-black uppercase tracking-tight text-white transition-colors group-hover:text-[#89d9d1]">
                    {stg.title}
                  </h4>
                  <p className="wrap-break-word mt-0.5 text-xs font-medium leading-tight text-slate-300">
                    {stg.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end border-t border-white/10 pt-1.5">
                <div aria-hidden="true" className={`size-2.5 rounded-full transition-colors ${dotClass}`} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

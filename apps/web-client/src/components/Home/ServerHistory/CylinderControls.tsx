import { ChevronLeft, ChevronRight, Compass } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Stage } from './types';

interface CylinderControlsProps {
  stages: Stage[];
  activeStageId: number;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSelectStage: (id: number) => void;
}

export function CylinderControls({
  stages,
  activeStageId,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onSelectStage,
}: Readonly<CylinderControlsProps>) {
  const { t } = useTranslation();

  return (
    <div className="mt-8 flex flex-col items-center justify-center gap-3">
      {/* Floating Navigation Dock */}
      <div className="inline-flex items-center gap-3 rounded-full border border-white/10 bg-[#090d16]/85 px-4 py-2 shadow-[0_12px_40px_rgba(0,0,0,0.6)] backdrop-blur-2xl">
        <button
          type="button"
          onClick={onPrev}
          disabled={!canPrev}
          aria-label={t('history_section.prev_stage', 'Etapa anterior')}
          className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/5 text-gray-300 transition-all hover:border-[#00e5ff]/50 hover:bg-[#00e5ff]/15 hover:text-[#00e5ff] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-white/10 disabled:hover:bg-white/5 disabled:hover:text-gray-300"
        >
          <ChevronLeft className="size-4" />
        </button>

        <div className="flex items-center gap-2 px-2">
          {stages.map((stg) => {
            const isActive = stg.id === activeStageId;
            return (
              <button
                key={stg.id}
                type="button"
                onClick={() => onSelectStage(stg.id)}
                aria-label={`${stg.stageName}: ${stg.title}`}
                className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black transition-all ${
                  isActive
                    ? 'border border-[#00e5ff]/60 bg-[#00e5ff]/20 text-[#00e5ff] shadow-[0_0_15px_rgba(0,229,255,0.4)]'
                    : 'text-gray-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span
                  className={`size-1.5 rounded-full transition-transform ${
                    isActive ? 'scale-125 bg-[#00e5ff]' : 'bg-gray-500'
                  }`}
                />
                <span className="font-mono text-[10px] tracking-wider">{stg.year}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onNext}
          disabled={!canNext}
          aria-label={t('history_section.next_stage', 'Siguiente etapa')}
          className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/5 text-gray-300 transition-all hover:border-[#00e5ff]/50 hover:bg-[#00e5ff]/15 hover:text-[#00e5ff] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-white/10 disabled:hover:bg-white/5 disabled:hover:text-gray-300"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      {/* Visual cylinder drag hint */}
      <div className="flex items-center gap-2 text-[11px] font-medium text-gray-400 opacity-80">
        <Compass className="size-3.5 animate-spin text-[#00e5ff] [animation-duration:12s]" />
        <span>
          {t(
            'history_section.drag_hint',
            'Arrastra para rotar el cilindro 3D • Clic en cualquier tarjeta para enfocar',
          )}
        </span>
      </div>
    </div>
  );
}

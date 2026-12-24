import React from 'react';
import { useTranslation } from 'react-i18next';
import { RotateCcw, Maximize2, Flame } from 'lucide-react';
import { BossPhaseData, BossAttack } from './defaultBossData';
import { BossCardTheme } from './bossCardTheme';
import { useBossCard3D } from './useBossCard3D';
import Lazy3DContainer from '../../UI/Lazy3DContainer';

interface BossCardViewport3DProps {
  activeModel: string;
  themeStyles: BossCardTheme;
  activePhases: BossPhaseData[];
  selectedPhase: number;
  onSwitchPhase: (phaseNum: number) => void;
  cardWrapperRef: React.RefObject<HTMLDivElement | null>;
  selectedAttack: BossAttack | null;
  activeClipOverride?: string | null;
}

function BossCard3DScene({
  activeModel,
  themeStyles,
  activePhases,
  selectedPhase,
  onSwitchPhase,
  cardWrapperRef,
  selectedAttack,
  activeClipOverride,
}: Readonly<BossCardViewport3DProps>) {
  const { t } = useTranslation();
  const { containerRef, isLoading, hasModel, resetView, toggleFullscreen } = useBossCard3D({
    activeModel,
    themeStyles,
    cardWrapperRef,
    selectedAttack,
    activeClipOverride,
  });

  return (
    <>
      {isLoading && (
        <div className="backdrop-blur-xs absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80">
          <div className="mb-2 size-6 animate-spin rounded-full border-2 border-neutral-600 border-t-white" />
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-300">
            {t('wiki.viewer3d.loading_model', 'Cargando 3D...')}
          </span>
        </div>
      )}

      <div
        ref={containerRef}
        className={`absolute inset-0 z-10 size-full ${hasModel ? '' : 'invisible'}`}
      />
      {!hasModel && (
        <p className="z-15 absolute inset-x-6 top-1/2 -translate-y-1/2 text-balance text-center text-lg text-gray-300">
          {t('wiki.boss.no_model')}
        </p>
      )}

      {activePhases.length > 1 && (
        <div className="absolute left-3 top-3 z-20 flex max-w-[72%] flex-wrap gap-2">
          {activePhases.map((phase) => (
            <button
              type="button"
              key={`phase-tab-${phase.phase_number}`}
              aria-pressed={selectedPhase === phase.phase_number}
              onClick={(e) => {
                e.stopPropagation();
                onSwitchPhase(phase.phase_number);
              }}
              className={`focus-visible:outline-(--accent) flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96] ${
                selectedPhase === phase.phase_number
                  ? themeStyles.activePhaseBtn
                  : 'border-neutral-700 bg-neutral-950/85 text-neutral-200 hover:bg-neutral-800 hover:text-white'
              }`}
            >
              <Flame aria-hidden="true" className="size-3.5 text-neutral-300" />
              <span>{phase.phase_name || `Fase ${phase.phase_number}`}</span>
              {phase.hp && (
                <span className="font-mono text-[9px] tabular-nums text-neutral-300">
                  ({phase.hp})
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      <div
        className={`absolute right-3 top-3 z-20 flex items-center gap-1.5 ${hasModel ? '' : 'hidden'}`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            resetView();
          }}
          aria-label={t('wiki.boss.reset_camera', 'Reiniciar cámara 360°')}
          className="focus-visible:outline-(--accent) flex size-11 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-black/60 text-gray-200 transition-colors hover:bg-black/85 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
          title={t('wiki.boss.reset_camera', 'Reiniciar cámara 360°')}
        >
          <RotateCcw aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleFullscreen();
          }}
          aria-label={t('wiki.boss.fullscreen', 'Pantalla completa 3D')}
          className="focus-visible:outline-(--accent) flex size-11 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-black/60 text-gray-200 transition-colors hover:bg-black/85 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
          title={t('wiki.boss.fullscreen', 'Pantalla completa 3D')}
        >
          <Maximize2 aria-hidden="true" className="size-4" />
        </button>
      </div>

      {hasModel && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-20">
          <span className="text-[13px] text-gray-300">
            {t('wiki.boss.drag_hint', 'Arrastra para rotar 360°')}
          </span>
        </div>
      )}
    </>
  );
}

export function BossCardViewport3D(props: Readonly<BossCardViewport3DProps>) {
  const { t } = useTranslation();

  return (
    <section
      aria-label={t('wiki.boss.viewer', 'Visualizador 3D interactivo')}
      className={`min-h-115 relative flex size-full cursor-grab items-center justify-center overflow-hidden rounded-2xl active:cursor-grabbing ${props.themeStyles.viewportBg}`}
    >
      <Lazy3DContainer className="absolute inset-0 size-full">
        <BossCard3DScene {...props} />
      </Lazy3DContainer>
    </section>
  );
}

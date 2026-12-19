import React from 'react';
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
  const { containerRef, isLoading, resetView, toggleFullscreen } = useBossCard3D({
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
            Cargando 3D...
          </span>
        </div>
      )}

      <div ref={containerRef} className="absolute inset-0 z-10 size-full" />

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

      <div className="absolute right-3 top-3 z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            resetView();
          }}
          aria-label="Reiniciar cámara 360°"
          className="focus-visible:outline-(--accent) flex size-11 cursor-pointer items-center justify-center rounded-lg border border-neutral-700 bg-neutral-900/85 text-neutral-200 transition-colors hover:bg-neutral-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
          title="Reiniciar Cámara 360°"
        >
          <RotateCcw aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleFullscreen();
          }}
          aria-label="Pantalla completa 3D"
          className="focus-visible:outline-(--accent) flex size-11 cursor-pointer items-center justify-center rounded-lg border border-neutral-700 bg-neutral-900/85 text-neutral-200 transition-colors hover:bg-neutral-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
          title="Pantalla Completa 3D"
        >
          <Maximize2 aria-hidden="true" className="size-4" />
        </button>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 z-20">
        <span className="rounded-sm border border-neutral-700 bg-neutral-900/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-neutral-300">
          Arrastra para rotar 360°
        </span>
      </div>
    </>
  );
}

export function BossCardViewport3D(props: Readonly<BossCardViewport3DProps>) {
  return (
    <section
      aria-label="Visualizador 3D interactivo"
      className={`min-h-115 relative flex size-full cursor-grab items-center justify-center overflow-hidden border-b border-white/10 active:cursor-grabbing lg:col-span-5 lg:border-b-0 lg:border-r ${props.themeStyles.viewportBg}`}
    >
      <Lazy3DContainer className="absolute inset-0 size-full">
        <BossCard3DScene {...props} />
      </Lazy3DContainer>
    </section>
  );
}

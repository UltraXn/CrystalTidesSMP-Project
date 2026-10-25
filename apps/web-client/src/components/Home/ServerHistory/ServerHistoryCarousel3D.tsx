import { useState, useEffect } from 'react';
import { m as motion, type PanInfo } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Stage1Card } from './Stage1Card';
import { Stage2Card } from './Stage2Card';
import { Stage3Card } from './Stage3Card';
import { Stage4Card } from './Stage4Card';
import { STAGE_FLOATING_ITEMS } from './serverHistoryData';
import type { Stage, StageFloatingItem } from './types';

interface ServerHistoryCarouselProps {
  stages: Stage[];
  activeStageId: number;
  onSelectStage: (id: number) => void;
  showWitherVideo: boolean;
  setShowWitherVideo: (show: boolean) => void;
  selectedPhotoModal: string | null;
  setSelectedPhotoModal: (modal: string | null) => void;
}

interface CardAppleTransform {
  x: string;
  scale: number;
  opacity: number;
  zIndex: number;
  filter: string;
  pointerEvents: 'auto' | 'none';
}

function getAppleCardTransform(offset: number, isMobile: boolean): CardAppleTransform {
  if (offset === 0) {
    return {
      x: '0%',
      scale: 1,
      opacity: 1,
      zIndex: 20,
      filter: 'brightness(1)',
      pointerEvents: 'auto',
    };
  }
  if (offset === -1) {
    return {
      x: isMobile ? '-106%' : '-88%',
      scale: 0.94,
      opacity: isMobile ? 0 : 0.42,
      zIndex: 10,
      filter: 'brightness(0.75)',
      pointerEvents: 'auto',
    };
  }
  if (offset === 1) {
    return {
      x: isMobile ? '106%' : '88%',
      scale: 0.94,
      opacity: isMobile ? 0 : 0.42,
      zIndex: 10,
      filter: 'brightness(0.75)',
      pointerEvents: 'auto',
    };
  }
  const isLeft = offset < 0;
  return {
    x: isLeft ? '-190%' : '190%',
    scale: 0.88,
    opacity: 0,
    zIndex: 1,
    filter: 'brightness(0.5)',
    pointerEvents: 'none',
  };
}

interface RenderCardProps {
  stageId: number;
  stage: Stage;
  floatingItems: StageFloatingItem[];
  showWitherVideo: boolean;
  setShowWitherVideo: (show: boolean) => void;
  selectedPhotoModal: string | null;
  setSelectedPhotoModal: (modal: string | null) => void;
}

function StageCardContent({
  stageId,
  stage,
  floatingItems,
  showWitherVideo,
  setShowWitherVideo,
  selectedPhotoModal,
  setSelectedPhotoModal,
}: Readonly<RenderCardProps>) {
  if (stageId === 1) {
    return <Stage1Card stage={stage} floatingItems={floatingItems} />;
  }
  if (stageId === 2) {
    return <Stage2Card stage={stage} floatingItems={floatingItems} />;
  }
  if (stageId === 3) {
    return (
      <Stage3Card
        stage={stage}
        floatingItems={floatingItems}
        setShowWitherVideo={setShowWitherVideo}
        setSelectedPhotoModal={setSelectedPhotoModal}
        showWitherVideo={showWitherVideo}
        selectedPhotoModal={selectedPhotoModal}
      />
    );
  }
  return <Stage4Card stage={stage} floatingItems={floatingItems} />;
}

interface ApplePaginationDockProps {
  stages: Stage[];
  activeStageId: number;
  onSelectStage: (id: number) => void;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}

function ApplePaginationDock({
  stages,
  activeStageId,
  onSelectStage,
  canPrev,
  canNext,
  onPrev,
  onNext,
}: Readonly<ApplePaginationDockProps>) {
  const { t } = useTranslation();

  return (
    <div className="mt-8 flex items-center justify-center">
      <div className="inline-flex items-center gap-3 rounded-full border border-white/10 bg-[#090d16]/85 px-4 py-2 shadow-[0_12px_40px_rgba(0,0,0,0.6)] backdrop-blur-2xl">
        <button
          type="button"
          onClick={onPrev}
          disabled={!canPrev}
          aria-label={t('history_section.prev_stage', 'Etapa anterior')}
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-white/70 transition-all hover:bg-white/10 hover:text-white active:scale-95 disabled:pointer-events-none disabled:opacity-20"
        >
          <ChevronLeft className="size-4" />
        </button>

        <div className="flex items-center gap-1.5 px-1">
          {stages.map((stg) => {
            const isActive = stg.id === activeStageId;
            return (
              <button
                key={stg.id}
                type="button"
                onClick={() => onSelectStage(stg.id)}
                aria-label={`${stg.stageName}: ${stg.title}`}
                className="group relative flex h-6 cursor-pointer items-center justify-center px-1"
              >
                <motion.div
                  layout
                  transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    isActive
                      ? 'w-8 bg-gradient-to-r from-[#00e5ff] to-[#89d9d1] shadow-[0_0_12px_rgba(0,229,255,0.7)]'
                      : 'w-2 bg-white/20 group-hover:bg-white/40'
                  }`}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onNext}
          disabled={!canNext}
          aria-label={t('history_section.next_stage', 'Siguiente etapa')}
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-white/70 transition-all hover:bg-white/10 hover:text-white active:scale-95 disabled:pointer-events-none disabled:opacity-20"
        >
          <ChevronRight className="size-4" />
        </button>

        <div className="border-l border-white/10 pl-3 pr-1 font-mono text-[11px] font-bold tracking-wider text-gray-400">
          <span className="text-white">0{activeStageId}</span>
          <span className="mx-1 text-gray-600">/</span>
          <span>0{stages.length}</span>
        </div>
      </div>
    </div>
  );
}

export function ServerHistoryCarousel({
  stages,
  activeStageId,
  onSelectStage,
  showWitherVideo,
  setShowWitherVideo,
  selectedPhotoModal,
  setSelectedPhotoModal,
}: Readonly<ServerHistoryCarouselProps>) {
  const { t } = useTranslation();
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768;
  });

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  const canPrev = activeStageId > 1;
  const canNext = activeStageId < stages.length;

  const handlePrev = () => {
    if (canPrev) onSelectStage(activeStageId - 1);
  };

  const handleNext = () => {
    if (canNext) onSelectStage(activeStageId + 1);
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const swipeThreshold = 50;
    if (info.offset.x < -swipeThreshold && canNext) {
      handleNext();
    } else if (info.offset.x > swipeThreshold && canPrev) {
      handlePrev();
    }
  };

  return (
    <div className="relative w-full select-none py-4">
      {/* Apple-style Cinematic Slider Stack */}
      <div className="relative grid w-full grid-cols-1 grid-rows-1 items-center justify-items-center">
        {stages.map((stg) => {
          const offset = stg.id - activeStageId;
          const transform = getAppleCardTransform(offset, isMobile);
          const isCenter = offset === 0;
          const floatingItems = STAGE_FLOATING_ITEMS[stg.id] || [];

          return (
            <motion.div
              key={stg.id}
              initial={false}
              animate={{
                x: transform.x,
                scale: transform.scale,
                opacity: transform.opacity,
                filter: transform.filter,
              }}
              transition={{
                type: 'spring',
                stiffness: 240,
                damping: 28,
                mass: 0.85,
              }}
              drag={isCenter ? 'x' : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.16}
              onDragEnd={isCenter ? handleDragEnd : undefined}
              style={{
                zIndex: transform.zIndex,
                pointerEvents: transform.pointerEvents,
              }}
              className="col-start-1 row-start-1 w-full max-w-5xl will-change-transform"
            >
              <div className="relative size-full">
                <StageCardContent
                  stageId={stg.id}
                  stage={stg}
                  floatingItems={floatingItems}
                  showWitherVideo={showWitherVideo}
                  setShowWitherVideo={setShowWitherVideo}
                  selectedPhotoModal={selectedPhotoModal}
                  setSelectedPhotoModal={setSelectedPhotoModal}
                />

                {/* Minimalist Apple Glassmorphic Shield for Inactive Peek Cards */}
                {!isCenter && (
                  <button
                    type="button"
                    aria-label={`${stg.stageName}: ${stg.title}`}
                    onClick={() => onSelectStage(stg.id)}
                    className="group/shield absolute inset-0 z-30 flex cursor-pointer items-center justify-center rounded-3xl bg-[#090d16]/40 backdrop-blur-[1px] transition-all duration-300 hover:bg-[#090d16]/15 hover:backdrop-blur-none"
                  >
                    <span className="rounded-full border border-white/20 bg-black/60 px-3.5 py-1.5 text-xs font-bold text-white opacity-0 shadow-lg backdrop-blur-md transition-opacity duration-300 group-hover/shield:opacity-100">
                      {stg.stageName}
                    </span>
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Floating Apple-Style Side Circular Frosted Controls (Desktop) */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 z-40 hidden -translate-y-1/2 justify-between px-2 sm:flex sm:px-4">
        <button
          type="button"
          onClick={handlePrev}
          disabled={!canPrev}
          aria-label={t('history_section.prev_stage', 'Etapa anterior')}
          className={`pointer-events-auto flex size-12 cursor-pointer items-center justify-center rounded-full border backdrop-blur-2xl transition-all duration-300 ${
            canPrev
              ? 'border-white/15 bg-black/50 text-white shadow-[0_8px_32px_rgba(0,0,0,0.5)] hover:scale-110 hover:border-white/30 hover:bg-black/75 hover:text-[#00e5ff] active:scale-95'
              : 'cursor-not-allowed border-transparent bg-transparent opacity-0'
          }`}
        >
          <ChevronLeft className="size-5" />
        </button>

        <button
          type="button"
          onClick={handleNext}
          disabled={!canNext}
          aria-label={t('history_section.next_stage', 'Siguiente etapa')}
          className={`pointer-events-auto flex size-12 cursor-pointer items-center justify-center rounded-full border backdrop-blur-2xl transition-all duration-300 ${
            canNext
              ? 'border-white/15 bg-black/50 text-white shadow-[0_8px_32px_rgba(0,0,0,0.5)] hover:scale-110 hover:border-white/30 hover:bg-black/75 hover:text-[#00e5ff] active:scale-95'
              : 'cursor-not-allowed border-transparent bg-transparent opacity-0'
          }`}
        >
          <ChevronRight className="size-5" />
        </button>
      </div>

      {/* Apple-Style Dynamic Island Pagination & Control Dock */}
      <ApplePaginationDock
        stages={stages}
        activeStageId={activeStageId}
        onSelectStage={onSelectStage}
        canPrev={canPrev}
        canNext={canNext}
        onPrev={handlePrev}
        onNext={handleNext}
      />
    </div>
  );
}

// Backwards-compatible alias
export const ServerHistoryCarousel3D = ServerHistoryCarousel;

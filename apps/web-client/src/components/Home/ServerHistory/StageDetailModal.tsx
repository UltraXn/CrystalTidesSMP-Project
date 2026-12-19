import { useEffect, useRef } from 'react';
import { m as motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Stage1Card } from './Stage1Card';
import { Stage2Card } from './Stage2Card';
import { Stage3Card } from './Stage3Card';
import { Stage4Card } from './Stage4Card';
import type { Stage, StageFloatingItem } from './types';

interface StageDetailModalProps {
  stage: Stage | null;
  onClose: () => void;
  floatingItems: StageFloatingItem[];
  showWitherVideo: boolean;
  setShowWitherVideo: (v: boolean) => void;
  selectedPhotoModal: string | null;
  setSelectedPhotoModal: (m: string | null) => void;
}

const STAGE_BRAND_COLORS: Record<number, string> = {
  1: '#a855f7',
  2: '#10b981',
  3: '#ef4444',
  4: '#00e5ff',
};

function StageActiveContent({
  stage,
  floatingItems,
  showWitherVideo,
  setShowWitherVideo,
  selectedPhotoModal,
  setSelectedPhotoModal,
}: Readonly<{
  stage: Stage;
  floatingItems: StageFloatingItem[];
  showWitherVideo: boolean;
  setShowWitherVideo: (v: boolean) => void;
  selectedPhotoModal: string | null;
  setSelectedPhotoModal: (m: string | null) => void;
}>) {
  if (stage.id === 1) {
    return <Stage1Card stage={stage} floatingItems={floatingItems} />;
  }
  if (stage.id === 2) {
    return <Stage2Card stage={stage} floatingItems={floatingItems} />;
  }
  if (stage.id === 3) {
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

export function StageDetailModal({
  stage,
  onClose,
  floatingItems,
  showWitherVideo,
  setShowWitherVideo,
  selectedPhotoModal,
  setSelectedPhotoModal,
}: Readonly<StageDetailModalProps>) {
  const { t } = useTranslation();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!stage) return undefined;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [stage]);

  if (!stage) return null;

  const brandColor = STAGE_BRAND_COLORS[stage.id] || '#00e5ff';

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xl sm:p-5 md:p-8"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.94, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.94, opacity: 0, y: 20 }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border bg-[#070a13] shadow-2xl"
          style={{
            borderColor: `${brandColor}60`,
            boxShadow: `0 0 60px ${brandColor}30, 0 25px 60px rgba(0,0,0,0.9)`,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top Bar */}
          <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-black/50 px-5 py-4 backdrop-blur-md sm:px-6">
            <div className="flex items-center gap-3">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-black uppercase tracking-wider"
                style={{
                  borderColor: `${brandColor}60`,
                  backgroundColor: `${brandColor}18`,
                  color: brandColor,
                }}
              >
                <Sparkles className="size-3 animate-pulse" />
                {stage.stageName}
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-[11px] font-bold text-gray-300">
                {stage.year}
              </span>
              <span className="hidden text-xs font-semibold text-gray-400 sm:inline-block">
                • {t('history_section.modal_interactive_hint', 'Experiencia interactiva completa')}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex size-9 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 text-gray-300 transition-colors hover:border-white/30 hover:bg-white/15 hover:text-white"
              aria-label={t('history_section.close_stage_modal', 'Cerrar')}
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Modal Interactive Content */}
          <div className="flex-1 overflow-y-auto p-4 [scrollbar-color:#00e5ff_rgba(0,0,0,0.3)] [scrollbar-width:thin] sm:p-6 md:p-8">
            <StageActiveContent
              stage={stage}
              floatingItems={floatingItems}
              showWitherVideo={showWitherVideo}
              setShowWitherVideo={setShowWitherVideo}
              selectedPhotoModal={selectedPhotoModal}
              setSelectedPhotoModal={setSelectedPhotoModal}
            />
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

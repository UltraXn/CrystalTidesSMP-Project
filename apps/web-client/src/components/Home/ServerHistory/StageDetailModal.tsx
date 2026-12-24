import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, m as motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import AccentTitle from '../../UI/AccentTitle';
import { StageDetailContent, useAltarMembers } from './StageDetailContent';
import { StageModel } from './StageModel';
import { STAGE_SCENES } from './stageScenes';
import type { Stage } from './types';

const CLOSE_BUTTON_CLASS =
  'focus-visible:outline-(--accent) absolute right-4 top-4 z-20 flex size-11 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2';

/** Blocks the page behind the dialog and gives the focus back when it closes. */
function useModalPage(isOpen: boolean) {
  // Layout effect: it must read the opener before the dialog takes the focus.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement;
    const root = document.getElementById('root');
    const { documentElement } = document;
    if (root) root.inert = true;
    documentElement.style.overflow = 'hidden';
    return () => {
      if (root) root.inert = false;
      documentElement.style.overflow = '';
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [isOpen]);
}

function StageDialog({ stage, onClose }: Readonly<{ stage: Stage; onClose: () => void }>) {
  const { t } = useTranslation();
  const [photo, setPhoto] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const altar = useAltarMembers();
  const scene = STAGE_SCENES[stage.id];

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  const closeTop = () => (photo ? setPhoto(null) : onClose());

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (photo) setPhoto(null);
      else onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [photo, onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="z-200 fixed inset-0 flex items-center justify-center bg-black/80 p-3 sm:p-6"
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stage-detail-title"
        initial={{ y: 24 }}
        animate={{ y: 0 }}
        exit={{ y: 24 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="bg-(--bg) relative flex max-h-full w-full max-w-5xl overflow-hidden rounded-3xl border border-white/10"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          ref={closeRef}
          type="button"
          onClick={closeTop}
          className={CLOSE_BUTTON_CLASS}
          aria-label={t('history_section.close_stage_modal', 'Cerrar')}
        >
          <X aria-hidden="true" className="size-5" />
        </button>

        <div className="min-w-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
          <header className="relative flex min-h-80 flex-col justify-end overflow-hidden px-5 pt-48 sm:min-h-96 sm:px-10 sm:pt-20">
            <img src={scene.image} alt="" className="absolute inset-0 size-full object-cover" />
            <div
              aria-hidden="true"
              className="from-(--bg) via-(--bg)/70 bg-linear-to-t absolute inset-0 to-black/30"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-2 mx-auto size-48 sm:inset-x-auto sm:right-10 sm:top-6 sm:size-80"
            >
              <StageModel
                stageId={stage.id}
                hoveredMember={altar.hoveredMember}
                linkedMembers={altar.linkedMembers}
              />
            </div>
            <div className="relative sm:max-w-[58%]">
              <p className="text-6xl/none font-extrabold tracking-tighter text-white sm:text-8xl/none">
                {scene.year}
              </p>
              <h2
                id="stage-detail-title"
                className="[&_em]:text-(--accent) mt-3 text-balance text-2xl/tight font-extrabold tracking-tight text-white sm:text-4xl/tight"
              >
                <AccentTitle
                  title={stage.title}
                  accent={t(`history_section.stage${stage.id}.title_accent`)}
                />
              </h2>
              <p className="mt-3 text-pretty text-[15px]/relaxed text-gray-200 sm:text-base/relaxed">
                {stage.narrativeSummary}
              </p>
            </div>
          </header>

          <StageDetailContent
            stage={stage}
            linkedMembers={altar.linkedMembers}
            onToggleMember={altar.toggleMember}
            onHoverMember={altar.setHoveredMember}
            onOpenPhoto={setPhoto}
          />
        </div>

        {photo && (
          <button
            type="button"
            onClick={() => setPhoto(null)}
            aria-label={t('history_section.detail.close_photo')}
            className="absolute inset-0 z-10 flex cursor-zoom-out items-center justify-center bg-black/95 p-4"
          >
            <img src={photo} alt="" className="max-h-full max-w-full rounded-xl object-contain" />
          </button>
        )}
      </motion.div>
    </motion.div>
  );
}

export function StageDetailModal({
  stage,
  onClose,
}: Readonly<{ stage: Stage | null; onClose: () => void }>) {
  useModalPage(stage !== null);

  return (
    <AnimatePresence>
      {stage && <StageDialog key={stage.id} stage={stage} onClose={onClose} />}
    </AnimatePresence>
  );
}

import { Fragment, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import AccentTitle from '../UI/AccentTitle';
import { StageDetailModal } from './ServerHistory/StageDetailModal';
import { StagePanel } from './ServerHistory/StagePanel';
import { StageTimeline } from './ServerHistory/StageTimeline';
import { getServerHistoryStages } from './ServerHistory/serverHistoryData';
import type { Stage } from './ServerHistory/types';
import { useStageScroll } from './ServerHistory/useStageScroll';

function getFade(index: number, count: number) {
  if (index === 0) return 'in';
  return index === count - 1 ? 'out' : undefined;
}

export default function ServerHistory() {
  const { t } = useTranslation();
  const [detailStage, setDetailStage] = useState<Stage | null>(null);

  const stages = getServerHistoryStages(t);
  const { sectionRef, activeIndex, settledIndex, isNear, scrollToStage } = useStageScroll(
    stages.length,
  );

  return (
    <div ref={sectionRef} className="relative">
      {stages.map((stage, index) => (
        <Fragment key={stage.id}>
          <StagePanel
            stage={stage}
            isActive={index === activeIndex}
            isUpcoming={index > settledIndex}
            showModel={isNear && Math.abs(index - activeIndex) <= 1}
            fade={getFade(index, stages.length)}
            onOpenDetail={setDetailStage}
          />
          {/* Scroll distance during which the stage stays still */}
          <div aria-hidden="true" className="h-[40lvh]" />
        </Fragment>
      ))}

      <div className="pointer-events-none absolute inset-0">
        <div className="max-w-360 xl:px-30 sticky top-0 mx-auto h-svh px-4 sm:px-8">
          <h2 className="[&_em]:text-(--accent) pt-32 text-2xl font-medium tracking-tight text-white max-sm:sr-only [&_em]:font-extrabold">
            <AccentTitle
              title={t('history_section.title', 'Historia de CrystalTides SMP')}
              accent={t('history_section.title_accent')}
            />
          </h2>
          <StageTimeline stages={stages} activeIndex={activeIndex} onSelect={scrollToStage} />
        </div>
      </div>

      {createPortal(
        <StageDetailModal stage={detailStage} onClose={() => setDetailStage(null)} />,
        document.body,
      )}
    </div>
  );
}

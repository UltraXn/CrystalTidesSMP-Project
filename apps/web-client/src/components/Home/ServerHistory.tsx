import { useState } from 'react';
import { History } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Section from '../Layout/Section';
import { StageSelectionTabs } from './ServerHistory/StageSelectionTabs';
import { RollingCylinderGallery } from './ServerHistory/RollingCylinderGallery';
import { getServerHistoryStages } from './ServerHistory/serverHistoryData';

export default function ServerHistory() {
  const { t } = useTranslation();
  const [activeStageId, setActiveStageId] = useState<number>(1);
  const [showWitherVideo, setShowWitherVideo] = useState<boolean>(false);
  const [selectedPhotoModal, setSelectedPhotoModal] = useState<string | null>(null);

  const handleStageSelect = (stageId: number) => {
    if (stageId === activeStageId) return;
    setActiveStageId(stageId);
  };

  const stages = getServerHistoryStages(t);

  return (
    <Section id="history" className="relative overflow-x-clip pb-16 pt-12">
      {/* Background radial glow */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-40">
        <div className="bg-linear-to-b via-[#00e5ff]/8 h-[800px] w-[1100px] rounded-full from-[#89d9d1]/15 to-transparent blur-[120px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header Section */}
        <div className="mb-10 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-[#00e5ff] backdrop-blur-md">
            <History className="size-3.5" />
            <span>{t('history_section.badge', 'NUESTRA HISTORIA')}</span>
          </div>
          <h2 className="mt-4 text-3xl font-black uppercase tracking-tight text-white sm:text-5xl md:text-6xl">
            {t('history_section.title', 'Historia de CrystalTides SMP')}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm font-medium text-gray-400 sm:text-base">
            {t(
              'history_section.desc',
              'De una pequeña pecerita entre amigos a una red comunitaria dedicada.',
            )}
          </p>
        </div>

        {/* Stage Selection Navigation */}
        <StageSelectionTabs
          stages={stages}
          activeStageId={activeStageId}
          onSelectStage={handleStageSelect}
        />

        {/* 3D Rolling Cylinder Gallery (Containing the actual stage cards in 3D orbit) */}
        <RollingCylinderGallery
          stages={stages}
          activeStageId={activeStageId}
          onSelectStage={handleStageSelect}
          showWitherVideo={showWitherVideo}
          setShowWitherVideo={setShowWitherVideo}
          selectedPhotoModal={selectedPhotoModal}
          setSelectedPhotoModal={setSelectedPhotoModal}
        />
      </div>
    </Section>
  );
}

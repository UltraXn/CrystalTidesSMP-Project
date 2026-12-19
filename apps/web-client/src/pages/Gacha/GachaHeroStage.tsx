import React from 'react';
import type { GachaTier, GachaReward, MappedGachaResult } from './types';
import type { GachaSpinSync } from '../../components/Gacha/gachaSpinSync';
import { useMotionPreference } from '../../hooks/useMotionPreference';
import { GachaMachine } from './GachaMachine';
import { GachaControls } from './GachaControls';
import { formatCost, RARITY_ICONS } from './gachaGameUtils';

const Gacha3DShowcase = React.lazy(() => import('../../components/Gacha/Gacha3DShowcase'));

interface GachaHeroStageProps {
  selectedTier: GachaTier;
  isOpening: boolean;
  isCelebrating: boolean;
  spinSync: GachaSpinSync | null;
  reelItemsSet: (GachaReward | MappedGachaResult)[][];
  reelRefs: React.RefObject<HTMLDivElement | null>[];
  killuBalance: number;
  hasFreeRollForTier: boolean;
  handleOpen: (qty: number) => void;
}

export const GachaHeroStage: React.FC<Readonly<GachaHeroStageProps>> = ({
  selectedTier,
  isOpening,
  isCelebrating,
  spinSync,
  reelItemsSet,
  reelRefs,
  killuBalance,
  hasFreeRollForTier,
  handleOpen,
}) => {
  const reduced = useMotionPreference();
  return (
    <div className="gacha-hero-stage">
      <div className="gacha-showcase-column">
        {!reduced && (
          <React.Suspense fallback={null}>
            <Gacha3DShowcase
              tierId={selectedTier.id}
              tierColor={selectedTier.color}
              isOpening={isOpening}
              isCelebrating={isCelebrating}
              spinSync={spinSync}
              reelItemsSet={reelItemsSet}
            />
          </React.Suspense>
        )}
      </div>

      <div id="gacha_machine_area" className="gacha-game-layout">
        <GachaMachine
          reelItemsSet={reelItemsSet}
          reelRefs={reelRefs as unknown as React.RefObject<HTMLDivElement>[]}
          isOpening={isOpening}
          RARITY_ICONS={RARITY_ICONS}
          selectedTier={selectedTier}
        />

        <GachaControls
          isOpening={isOpening}
          selectedTier={selectedTier}
          killuBalance={killuBalance}
          rollGacha={handleOpen}
          formatCost={formatCost}
          hasFreeRoll={hasFreeRollForTier}
        />
      </div>
    </div>
  );
};

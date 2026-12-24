import React from 'react';
import { useMotionPreference } from '../../hooks/useMotionPreference';
import type { GachaSpinSync } from '../../components/Gacha/gachaSpinSync';

/** Small screens have no room for `GachaPillars`, so theirs stand behind the cabinet. */
const PILLAR = 'w-[36%]';

const GachaCabinet = React.lazy(() => import('../../components/Gacha/GachaCabinet'));

interface GachaCabinetStageProps {
  level: number;
  isOpening?: boolean;
  spin?: GachaSpinSync | null;
  className?: string;
}

export function GachaCabinetStage({
  level,
  isOpening,
  spin,
  className = '',
}: Readonly<GachaCabinetStageProps>) {
  const reduced = useMotionPreference();
  return (
    <div className={`relative [container-type:size] ${className}`}>
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-[5cqh] mx-auto flex max-w-[90cqh] justify-between lg:hidden"
      >
        <img src="/images/gacha/pilar.webp" alt="" className={PILLAR} />
        <img src="/images/gacha/pilar.webp" alt="" className={`${PILLAR} -scale-x-100`} />
      </div>
      {reduced ? (
        <img
          src="/images/gacha/cabina.webp"
          alt=""
          className="absolute inset-0 size-full object-contain py-2"
        />
      ) : (
        <React.Suspense fallback={null}>
          <GachaCabinet
            level={level}
            isOpening={isOpening}
            spin={spin}
            className="absolute inset-0"
          />
        </React.Suspense>
      )}
    </div>
  );
}

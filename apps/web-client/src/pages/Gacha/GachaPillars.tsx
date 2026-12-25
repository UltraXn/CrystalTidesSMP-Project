import React, { useCallback, useState } from 'react';
import { useMotionPreference } from '../../hooks/useMotionPreference';

const GachaPillarModels = React.lazy(() => import('../../components/Gacha/GachaPillarModels'));

const PILLAR = 'absolute bottom-0 top-22 h-[calc(100%-5.5rem)] w-24 xl:w-32';
const PLACES = [`${PILLAR} left-2`, `${PILLAR} right-2 -scale-x-100`] as const;

/** Flat drawing of the pillar, for browsers that cannot show the 3D model. */
function FlatPillar({ className }: Readonly<{ className: string }>) {
  return (
    <div className={`flex flex-col ${className}`}>
      <img src="/images/gacha/pilar-capitel.webp" alt="" className="w-full" />
      <div className="-my-px flex-1 bg-[url(/images/gacha/pilar-fuste.webp)] bg-[length:100%_auto] bg-repeat-y" />
      <img src="/images/gacha/pilar-base.webp" alt="" className="w-full" />
    </div>
  );
}

/** Room that the page leaves on each side for the pillars. */
export const PILLARS_GUTTER = 'relative lg:px-28! xl:px-36!';

/** Two pillars that frame the whole page, from the navbar to the footer. */
export function GachaPillars() {
  const reduced = useMotionPreference();
  const [flat, setFlat] = useState(false);
  const showFlat = useCallback(() => setFlat(true), []);
  return (
    <div aria-hidden="true" className="pointer-events-none max-lg:hidden">
      {flat ? (
        PLACES.map((place) => <FlatPillar key={place} className={place} />)
      ) : (
        <React.Suspense fallback={null}>
          <GachaPillarModels pillarClassNames={PLACES} turnOnScroll={!reduced} onError={showFlat} />
        </React.Suspense>
      )}
    </div>
  );
}

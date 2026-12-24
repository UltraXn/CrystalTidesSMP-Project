import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import AccentTitle from '../../UI/AccentTitle';
import { StageModel } from './StageModel';
import { STAGE_SCENES } from './stageScenes';
import type { FeatureItem, Stage } from './types';

interface StagePanelProps {
  stage: Stage;
  isActive: boolean;
  /** Not reached yet: it still slides in with rounded corners. */
  isUpcoming: boolean;
  showModel: boolean;
  /** Side that blends into the neighbouring section, for the first and last stage. */
  fade?: 'in' | 'out';
  onOpenDetail: (stage: Stage) => void;
}

function FeatureIcon({ feature }: Readonly<{ feature: FeatureItem }>) {
  if (feature.imageSrc) {
    return (
      <img
        src={feature.imageSrc}
        alt=""
        className="size-7 shrink-0 object-contain brightness-150"
      />
    );
  }
  if (!feature.icon) return null;
  return (
    <span className="shrink-0" style={{ color: feature.brandColor }}>
      <feature.icon className="size-6" />
    </span>
  );
}

/** Full-screen stage that sticks to the top until the next one slides over it. */
export function StagePanel({
  stage,
  isActive,
  isUpcoming,
  showModel,
  fade,
  onOpenDetail,
}: Readonly<StagePanelProps>) {
  const { t } = useTranslation();
  const scene = STAGE_SCENES[stage.id];

  return (
    <article
      className={`sticky top-0 h-lvh overflow-hidden transition-[border-radius] duration-500 ${fade === 'in' ? '' : 'bg-(--bg) pointer-events-auto'} ${isUpcoming ? 'rounded-t-[2.5rem]' : ''}`}
    >
      <div className={`absolute inset-0 ${fade ? `history-fade-${fade}` : ''}`}>
        <img
          src={scene.image}
          alt=""
          loading="lazy"
          className="absolute inset-0 size-full object-cover"
        />
        <div aria-hidden="true" className="history-veil absolute inset-0" />
      </div>

      <div className="max-w-360 xl:px-30 min-[69rem]:pb-16 relative mx-auto flex h-svh flex-col justify-end px-4 pb-28 sm:px-8">
        <div
          aria-hidden="true"
          className="min-[69rem]:right-36 min-[69rem]:top-[44%] min-[69rem]:size-[min(36rem,72svh)] min-[69rem]:-translate-y-1/2 pointer-events-none absolute max-sm:inset-x-0 max-sm:top-20 max-sm:mx-auto max-sm:size-72 sm:right-24 sm:top-20 sm:size-96 xl:right-56 [@media(max-height:42rem)]:max-sm:size-40"
        >
          {showModel && <StageModel stageId={stage.id} />}
        </div>

        <p className="relative whitespace-nowrap text-[clamp(4.5rem,min(13vw,21svh),11rem)] font-extrabold leading-[0.88] tracking-tighter text-white">
          {scene.year}
        </p>
        <h3 className="section-title relative mt-4 max-w-3xl">
          <AccentTitle
            title={stage.title}
            accent={t(`history_section.stage${stage.id}.title_accent`)}
          />
        </h3>
        <p className="relative mt-4 max-w-xl text-pretty text-[15px]/relaxed text-gray-200 md:text-lg/relaxed">
          {stage.narrativeSummary}
        </p>

        {stage.features && (
          <ul className="relative mt-5 flex max-w-4xl flex-wrap gap-x-7 gap-y-3 max-sm:gap-x-5 [@media(max-height:44rem)]:max-sm:hidden">
            {stage.features.map((feature) => (
              <li
                key={feature.title}
                className="flex items-center gap-2.5 text-[13px] font-semibold text-white md:text-[15px]"
              >
                <FeatureIcon feature={feature} />
                {feature.title}
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          tabIndex={isActive ? 0 : -1}
          onClick={() => onOpenDetail(stage)}
          className="hover:bg-(--accent) focus-visible:outline-(--accent) group pointer-events-auto relative mt-6 inline-flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-black transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t(`history_section.explore_stage_${stage.id}`)}
          <ArrowRight
            aria-hidden="true"
            className="size-4 transition-transform group-hover:translate-x-1"
          />
        </button>
      </div>
    </article>
  );
}

import { RadarSkeleton } from '../../Skeletons/SkeletonBlocks';
import React, { Suspense, lazy } from 'react';
import { m as motion } from 'framer-motion';
import { ArrowRight, Lightbulb, Star } from 'lucide-react';
import { Link } from 'react-router';
import type { TFunction } from 'i18next';
import type { Role } from '../aboutRolesData';
import { PRESTIGE_TIERS } from '../aboutRolesData';

const AboutRolesRadar = lazy(() => import('../AboutRolesRadar'));

interface AboutRolesDetailCardProps {
  currentRole: Role;
  radarData: Array<{ subject: string; A: number }>;
  activeDetailTab: 'titles' | 'prestige';
  setActiveDetailTab: (tab: 'titles' | 'prestige') => void;
  t: TFunction;
}

const TABS = [
  { id: 'titles', labelKey: 'about.roles.titles_tab', label: 'Títulos (1-5)' },
  { id: 'prestige', labelKey: 'about.roles.prestige_tab', label: 'Prestigios' },
] as const;

function RankRows({ currentRole, t }: Readonly<{ currentRole: Role; t: TFunction }>) {
  return (
    <ul className="divide-y divide-white/10">
      {currentRole.ranks.map((rank) => {
        const isTop = rank.levelNum === 5;
        const rankKey = `about.roles.branch.${currentRole.id}.rank.${rank.levelNum}`;
        return (
          <li key={rank.levelNum} className="min-h-13 flex items-center gap-3 py-2">
            <span
              className={`w-18 flex shrink-0 items-center gap-1.5 text-xs font-medium uppercase tabular-nums ${isTop ? 'text-(--accent)' : 'text-gray-300'}`}
            >
              {isTop && <Star className="size-3.5" aria-hidden="true" />}
              {isTop
                ? t('about.roles.top', 'TOP')
                : t('about.roles.level', 'NIVEL {{level}}', { level: rank.levelNum })}
            </span>
            {rank.item && (
              <img
                src={rank.item}
                alt=""
                aria-hidden="true"
                width={24}
                height={24}
                className="size-6 shrink-0 object-contain"
              />
            )}
            <span
              className={`min-w-0 flex-1 text-base/snug font-semibold ${isTop ? 'text-(--accent)' : 'text-white'}`}
            >
              {t(`${rankKey}.name`, rank.rankName)}
            </span>
            <span className="text-right text-[13px]/snug tabular-nums text-gray-300">
              {t(`${rankKey}.req`, rank.reqText)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function PrestigeRows({ t }: Readonly<{ t: TFunction }>) {
  return (
    <>
      <p className="text-pretty py-4 text-sm/relaxed text-gray-300">
        {t(
          'about.roles.prestige_desc',
          'Los Niveles de Prestigio recompensan la constancia de los jugadores que maxean sus estadísticas de maestría en CrystalTides.',
        )}
      </p>
      <ul className="divide-y divide-white/10 border-t border-white/10">
        {PRESTIGE_TIERS.map((tier) => (
          <li key={tier.level} className="min-h-13 flex items-center gap-3 py-2">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: tier.color }}
            />
            <span className="min-w-0 flex-1 text-base/snug font-semibold text-white">
              {t(`about.roles.prestige.tier${tier.level}.name`, tier.name)}
            </span>
            <span className="max-w-[45%] text-right text-[13px]/snug text-gray-300">
              {t(`about.roles.prestige.tier${tier.level}.req`, tier.req)}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export const AboutRolesDetailCard: React.FC<Readonly<AboutRolesDetailCardProps>> = ({
  currentRole,
  radarData,
  activeDetailTab,
  setActiveDetailTab,
  t,
}) => {
  return (
    <motion.div
      key={currentRole.id}
      id={`role-panel-${currentRole.id}`}
      role="tabpanel"
      aria-labelledby={`role-tab-${currentRole.id}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.25 }}
      className="@container min-w-0"
    >
      <div className="flex items-center gap-5">
        <img
          src={currentRole.iconUrl}
          alt=""
          aria-hidden="true"
          className="size-12 shrink-0 object-contain sm:size-14"
        />
        <div className="min-w-0">
          <p className="text-(--accent) mb-1 text-xs font-semibold uppercase tracking-wider">
            {t('about.roles.custom_branch', 'Rama de Progresión Personalizada')}
          </p>
          <h3 className="text-balance text-3xl/tight font-extrabold tracking-tight text-white sm:text-4xl/tight">
            {t(`about.roles.branch.${currentRole.id}.title`, currentRole.title)}
          </h3>
        </div>
      </div>

      <p className="mt-5 max-w-3xl text-pretty text-base/relaxed text-gray-200 sm:text-lg/relaxed">
        {t(`about.roles.branch.${currentRole.id}.desc`, currentRole.description)}
      </p>

      <div className="@2xl:flex @2xl:gap-8 @2xl:divide-y-0 mt-5 divide-y divide-white/10 border-y border-white/10">
        <p className="flex shrink-0 flex-wrap items-baseline gap-x-3 gap-y-1 py-3.5">
          <span className="text-sm text-gray-300">{t('about.roles.metric_label', 'Métrica:')}</span>
          <span className="text-base font-semibold text-white">
            {t(`about.roles.branch.${currentRole.id}.metric`, currentRole.benchmarkMetric)}
          </span>
        </p>
        <p className="flex items-start gap-3 py-3.5 text-sm/relaxed text-gray-300">
          <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="max-w-xl text-pretty">
            {t(`about.roles.branch.${currentRole.id}.formula`, currentRole.formulaDesc)}
          </span>
        </p>
      </div>

      <div className="@2xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] mt-6 grid grid-cols-1 gap-10">
        <div className="min-w-0">
          <h4 className="text-(--accent) text-xs font-semibold uppercase tracking-wider">
            {t('about.roles.radar_view', 'Vista de Radar')}
          </h4>
          <div className="h-68 mt-2 w-full min-w-0">
            <Suspense fallback={<RadarSkeleton />}>
              <AboutRolesRadar data={radarData} colorHex="var(--accent)" />
            </Suspense>
          </div>
        </div>

        <div className="min-w-0">
          <div
            role="group"
            aria-label={t('about.roles.tabs_label', 'Detalles de progresión')}
            className="flex gap-2 border-b border-white/10"
          >
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={activeDetailTab === tab.id}
                onClick={() => setActiveDetailTab(tab.id)}
                className={`focus-visible:outline-(--accent) -mb-px min-h-12 cursor-pointer rounded-t-lg border-b-2 px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  activeDetailTab === tab.id
                    ? 'border-(--accent) text-(--accent)'
                    : 'border-transparent text-gray-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                {t(tab.labelKey, tab.label)}
              </button>
            ))}
          </div>

          {activeDetailTab === 'titles' ? (
            <RankRows currentRole={currentRole} t={t} />
          ) : (
            <PrestigeRows t={t} />
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-col items-start justify-between gap-5 border-t border-white/10 pt-6 sm:flex-row sm:items-center">
        <div>
          <h4 className="text-balance text-xl/tight font-extrabold tracking-tight text-white">
            {t('about.roles.track_progress', 'Mide tu Progresión en Tiempo Real')}
          </h4>
          <p className="mt-1.5 text-pretty text-sm text-gray-300">
            {t(
              'about.roles.track_desc',
              'Vincula tu cuenta de Minecraft para actualizar tus insignias.',
            )}
          </p>
        </div>
        <Link
          to="/account?tab=overview"
          className="bg-(--accent) focus-visible:outline-(--accent) min-h-13 focus-visible:outline-offset-3 inline-flex shrink-0 items-center gap-2.5 rounded-xl px-7 text-[15px] font-semibold text-black transition-[transform,filter] duration-200 hover:brightness-110 focus-visible:outline-2 active:scale-[0.97]"
        >
          {t('about.roles.view_status', 'Ver Mi Estado')}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </motion.div>
  );
};

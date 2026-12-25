import { useTranslation } from 'react-i18next';
import { Sparkles, ArrowRight, Radio } from 'lucide-react';
import { Minecraft3DAltarCanvas } from '../Minecraft3DAltarCanvas';
import { Minecraft3DServerRackCanvas } from '../Minecraft3DServerRackCanvas';
import { TwitchIcon } from './StageSharedComponents';
import type { Stage } from './types';

interface CylinderStageCardProps {
  stage: Stage;
  isActive: boolean;
  cardW: number;
  cardH: number;
  onFocus: () => void;
  onOpenModal: (stage: Stage) => void;
}

const STAGE_BRAND_COLORS: Record<number, string> = {
  1: '#a855f7',
  2: '#10b981',
  3: '#ef4444',
  4: '#00e5ff',
};

function getStageBrandColor(stageId: number): string {
  return STAGE_BRAND_COLORS[stageId] || '#00e5ff';
}

function StageHeroVisual({
  stageId,
  brandColor,
}: Readonly<{ stageId: number; brandColor: string }>) {
  if (stageId === 1) {
    return (
      <div className="relative flex size-40 items-center justify-center sm:size-48">
        <div
          className="absolute inset-0 rounded-full opacity-30 blur-2xl transition-opacity"
          style={{ background: brandColor }}
        />
        <div className="relative flex size-28 items-center justify-center rounded-3xl border border-[#9146ff]/40 bg-black/60 p-5 shadow-[0_0_40px_rgba(145,70,255,0.4)] backdrop-blur-xl sm:size-32">
          <TwitchIcon className="size-16 animate-pulse text-[#9146ff] drop-shadow-[0_0_20px_rgba(145,70,255,0.9)]" />
        </div>
      </div>
    );
  }

  if (stageId === 2) {
    return (
      <div className="relative flex size-44 items-center justify-center sm:size-52">
        <div
          className="absolute inset-0 rounded-full opacity-20 blur-2xl"
          style={{ background: brandColor }}
        />
        <div className="pointer-events-none size-full">
          <Minecraft3DAltarCanvas stageId={2} accentColor={brandColor} />
        </div>
      </div>
    );
  }

  if (stageId === 3) {
    return (
      <div className="relative flex size-44 items-center justify-center sm:size-52">
        <div
          className="absolute inset-0 rounded-full opacity-20 blur-2xl"
          style={{ background: brandColor }}
        />
        <div className="pointer-events-none size-full">
          <Minecraft3DAltarCanvas stageId={3} accentColor={brandColor} />
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex size-44 items-center justify-center sm:size-52">
      <div
        className="absolute inset-0 rounded-full opacity-20 blur-2xl"
        style={{ background: brandColor }}
      />
      <div className="pointer-events-none size-full">
        <Minecraft3DServerRackCanvas accentColor={brandColor} />
      </div>
    </div>
  );
}

function getExploreButtonText(stageId: number, t: (k: string, d: string) => string): string {
  if (stageId === 1) return t('history_section.explore_stage_1', 'Explorar Orígenes');
  if (stageId === 2) return t('history_section.explore_stage_2', 'Abrir Altar & Staff');
  if (stageId === 3) return t('history_section.explore_stage_3', 'Ver Combate & Fotos');
  return t('history_section.explore_stage_4', 'Ver Infraestructura');
}

export function CylinderStageCard({
  stage,
  isActive,
  cardW,
  cardH,
  onFocus,
  onOpenModal,
}: Readonly<CylinderStageCardProps>) {
  const { t } = useTranslation();
  const brandColor = getStageBrandColor(stage.id);
  const exploreText = getExploreButtonText(stage.id, t);

  return (
    <div
      className="relative size-full select-none"
      style={{
        transformStyle: 'preserve-3d',
      }}
    >
      {/* Front Face - Stage Preview Card */}
      <div
        className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-3xl border p-5 transition-all duration-500 [-webkit-backface-visibility:hidden] [backface-visibility:hidden] sm:p-6"
        style={{
          width: cardW,
          height: cardH,
          left: -cardW / 2,
          top: -cardH / 2,
          borderColor: isActive ? brandColor : 'rgba(255,255,255,0.12)',
          backgroundColor: '#070a13',
          boxShadow: isActive
            ? `0 0 50px ${brandColor}35, 0 20px 50px rgba(0,0,0,0.85)`
            : '0 12px 35px rgba(0,0,0,0.7)',
        }}
      >
        {/* Ambient Top Glow */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-25"
          style={{
            background: `radial-gradient(ellipse at top, ${brandColor} 0%, transparent 70%)`,
          }}
        />

        {/* Top Header Pill Bar */}
        <div className="relative z-10 flex shrink-0 items-center justify-between">
          <span
            className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-xs font-black uppercase tracking-wider"
            style={{
              borderColor: `${brandColor}60`,
              backgroundColor: `${brandColor}18`,
              color: brandColor,
            }}
          >
            <Radio className="size-3.5 animate-ping" />
            {stage.stageName}
          </span>
          <span className="rounded-full border border-white/10 bg-black/60 px-3.5 py-1.5 font-mono text-xs font-bold text-gray-300">
            {stage.year}
          </span>
        </div>

        {/* Center Hero Preview: 3D Canvas / Visual, Title & Narrative */}
        <div className="my-auto flex flex-col items-center justify-center text-center">
          <StageHeroVisual stageId={stage.id} brandColor={brandColor} />

          <h4 className="mt-2 text-xl font-black uppercase tracking-tight text-white drop-shadow-md sm:text-2xl">
            {stage.title}
          </h4>

          <p className="mt-2 line-clamp-3 max-w-sm text-xs/relaxed font-medium text-gray-300 sm:text-sm/relaxed">
            {stage.narrativeSummary}
          </p>
        </div>

        {/* Bottom Highlights & Action Button */}
        <div className="relative z-10 flex shrink-0 flex-col gap-3.5 border-t border-white/10 pt-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {stage.features?.slice(0, 3).map((f) => (
              <span
                key={f.title}
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-gray-200 backdrop-blur-sm"
              >
                {f.badgeText}
              </span>
            ))}
          </div>

          {isActive ? (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onOpenModal(stage);
              }}
              className="group flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border py-3 text-xs font-black uppercase tracking-wider text-white shadow-xl backdrop-blur-md transition-all hover:scale-[1.02] active:scale-[0.98]"
              style={{
                borderColor: `${brandColor}80`,
                backgroundColor: `${brandColor}25`,
                boxShadow: `0 0 25px ${brandColor}40`,
              }}
            >
              <Sparkles className="size-4 animate-pulse" style={{ color: brandColor }} />
              <span>{exploreText}</span>
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </button>
          ) : (
            <div className="flex w-full items-center justify-center py-2 text-center">
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-gray-400">
                {t('history_section.view_stage', 'Ver etapa')}
              </span>
            </div>
          )}
        </div>

        {/* Depth shadow overlay from 3D lighting */}
        <div className="pointer-events-none absolute inset-0 bg-black opacity-[var(--cc-depth,0)] transition-opacity duration-300" />

        {/* Inactive Click Overlay */}
        {!isActive && (
          <button
            type="button"
            aria-label={`${stage.stageName}: ${stage.title} (${t('history_section.view_stage', 'Ver etapa')})`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onFocus();
            }}
            className="group/shield pointer-events-auto absolute inset-0 z-30 flex cursor-pointer items-center justify-center bg-[#070a13]/40 backdrop-blur-[1px] transition-all duration-300 hover:bg-transparent hover:backdrop-blur-none"
          >
            <span className="rounded-full border border-white/20 bg-black/80 px-4 py-2 font-mono text-[11px] font-black uppercase tracking-wider text-white opacity-0 shadow-2xl backdrop-blur-md transition-opacity duration-300 group-hover/shield:opacity-100">
              {stage.stageName} • {t('history_section.view_stage', 'Ver etapa')}
            </span>
          </button>
        )}
      </div>

      {/* Back Face (Cylinder Wall with dark frosted plate) */}
      <div
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-3xl border border-white/5 bg-[#050811]/95 p-6 shadow-2xl backdrop-blur-2xl [-webkit-backface-visibility:hidden] [backface-visibility:hidden]"
        style={{
          width: cardW,
          height: cardH,
          left: -cardW / 2,
          top: -cardH / 2,
          transform: 'rotateY(180deg)',
        }}
      >
        <div
          className="absolute inset-0 opacity-10"
          style={{
            background: `radial-gradient(circle at center, ${brandColor} 0%, transparent 70%)`,
          }}
        />
        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="rounded-full border border-white/10 bg-black/60 px-4 py-1.5 font-mono text-xs font-black tracking-widest text-white/50">
            {stage.stageName} • {stage.year}
          </div>
          <span className="mt-4 max-w-[200px] text-xs font-semibold uppercase tracking-wider text-white/30">
            {stage.title}
          </span>
        </div>
        <div className="pointer-events-none absolute inset-0 bg-black/60 opacity-[var(--cc-depth,0)]" />
      </div>
    </div>
  );
}

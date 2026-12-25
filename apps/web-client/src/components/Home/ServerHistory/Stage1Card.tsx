import type React from 'react';
import { Server, Sparkles } from 'lucide-react';
import { Minecraft3DSkullCanvas } from '../Minecraft3DSkullCanvas';
import { Minecraft3DServerRackMiniCanvas } from '../Minecraft3DServerRackMiniCanvas';
import { FloatingItem, StageHeader, TwitchIcon } from './StageSharedComponents';
import type { Stage, StageFloatingItem, FeatureItem } from './types';

function getFeatureBgIcon(f: FeatureItem) {
  const titleLower = f.title.toLowerCase();
  if (titleLower.includes('forgotten')) {
    return (
      <div className="size-20">
        <Minecraft3DSkullCanvas size={80} />
      </div>
    );
  }
  if (titleLower.includes('ubuntu') || titleLower.includes('dedicated')) {
    return <Server className="size-16 text-white" />;
  }
  if (f.imageSrc) {
    return <img src={f.imageSrc} alt={f.title} className="size-16 object-contain" />;
  }
  if (f.icon) {
    return <f.icon className="size-16 text-white" />;
  }
  return <Sparkles className="size-16 text-white" />;
}

function getFeatureBadgeIcon(f: FeatureItem, brandColor: string) {
  const titleLower = f.title.toLowerCase();
  if (titleLower.includes('forgotten')) {
    return <Minecraft3DSkullCanvas size={44} className="size-full" />;
  }
  if (titleLower.includes('ubuntu') || titleLower.includes('dedicated')) {
    return <Minecraft3DServerRackMiniCanvas />;
  }
  if (f.imageSrc) {
    return (
      <img
        src={f.imageSrc}
        alt={f.title}
        className="size-full object-contain drop-shadow-[0_0_8px_rgba(0,229,255,0.4)] filter"
      />
    );
  }
  if (f.icon) {
    return <f.icon className="size-5" style={{ color: brandColor }} />;
  }
  return <Sparkles className="size-5" style={{ color: brandColor }} />;
}

export function StageFeatures({ features }: Readonly<{ features: FeatureItem[] }>) {
  return (
    <div className="relative z-10 flex flex-wrap justify-center gap-3 border-t border-white/10 pt-3">
      {features.map((f) => {
        const brandColor = f.brandColor ?? '#00e5ff';

        return (
          <div
            key={`feature-${f.title}`}
            className="group relative flex min-w-48 max-w-72 flex-1 flex-col justify-between gap-2.5 overflow-hidden rounded-2xl border border-white/10 bg-[#0d0f14]/90 p-3.5 shadow-xl transition-all duration-300 hover:scale-[1.02]"
            style={
              {
                '--brand-color': brandColor,
              } as React.CSSProperties
            }
          >
            <div className="pointer-events-none absolute -bottom-3 -right-3 scale-110 transform opacity-15 transition-opacity group-hover:opacity-35">
              {getFeatureBgIcon(f)}
            </div>
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex size-9 items-center justify-center rounded-xl border border-white/10 bg-black/60 p-1 shadow-md">
                {getFeatureBadgeIcon(f, brandColor)}
              </div>
              <span
                className="rounded-md border px-2 py-0.5 text-[9px] font-black uppercase tracking-widest"
                style={{
                  color: brandColor,
                  backgroundColor: `${brandColor}20`,
                  borderColor: `${brandColor}50`,
                }}
              >
                {f.badgeText}
              </span>
            </div>
            <div className="relative z-10 space-y-1 text-left">
              <h5 className="text-xs font-black uppercase tracking-wide text-white transition-colors group-hover:opacity-90">
                {f.title}
              </h5>
              <p className="text-[11px]/snug text-gray-400">{f.desc}</p>
            </div>
            <div
              className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-[0.001] transition-transform duration-300 group-hover:scale-x-100"
              style={{
                backgroundColor: brandColor,
                boxShadow: `0 0 10px ${brandColor}`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

export function Stage1Card({
  stage,
  floatingItems,
}: Readonly<{ stage: Stage; floatingItems: StageFloatingItem[] }>) {
  return (
    <div className="relative flex size-full flex-col justify-between overflow-hidden">
      {floatingItems.map((item, idx) => (
        <FloatingItem key={item.pos} item={item} idx={idx} />
      ))}
      <StageHeader stage={stage} />
      <div className="relative z-10 my-auto flex flex-col items-center justify-center py-2 text-center">
        <div className="group relative mb-4 flex size-20 items-center justify-center overflow-hidden rounded-2xl border border-[#9146ff]/40 bg-black/60 p-3.5 shadow-[0_0_30px_rgba(145,70,255,0.3)] backdrop-blur-xl sm:size-24">
          <div
            className="absolute inset-0 opacity-25 transition-opacity"
            style={{
              background: `radial-gradient(circle, #9146ff 0%, transparent 70%)`,
            }}
          />
          <TwitchIcon className="relative z-10 size-11 animate-pulse text-[#9146ff] drop-shadow-[0_0_15px_rgba(145,70,255,0.8)]" />
        </div>
        <p className="mx-auto max-w-2xl rounded-2xl border border-white/10 bg-black/60 p-4 text-xs/relaxed font-medium text-gray-200 shadow-xl backdrop-blur-md sm:p-5 sm:text-sm/relaxed">
          {stage.narrativeSummary}
        </p>
      </div>
      {stage.features && <StageFeatures features={stage.features} />}
    </div>
  );
}

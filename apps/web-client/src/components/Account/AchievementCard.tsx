import React from 'react';
import { useTranslation } from 'react-i18next';
import { Medal, Lock, Share2 } from 'lucide-react';

export interface AchievementCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  unlocked: boolean;
  criteria?: string;
  onShare?: () => void;
  color?: string;
}

const AchievementCard = ({
  title,
  description,
  icon,
  unlocked,
  criteria,
  onShare,
  color = '#4CAF50',
}: AchievementCardProps) => {
  const { t } = useTranslation();

  return (
    <div
      className={`rounded-4xl group relative flex flex-col items-center overflow-hidden p-8 text-center transition-colors duration-500 ${unlocked ? 'border border-white/10 bg-white/5 hover:-translate-y-1 hover:bg-white/10' : 'border border-dashed border-white/15 bg-white/2 opacity-85'}`}
      style={{ '--accent-color': color } as React.CSSProperties}
    >
      {/* Background Glow */}
      {unlocked && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity group-hover:opacity-10"
          style={{ background: `radial-gradient(circle at center, ${color} 0%, transparent 70%)` }}
        />
      )}

      {/* Status Badges */}
      <div className="absolute right-5 top-5 flex flex-col items-center gap-2">
        {unlocked ? (
          <>
            <div
              aria-hidden="true"
              className="flex size-9 items-center justify-center rounded-full bg-white/5"
              style={{ color }}
            >
              <Medal size={14} className="drop-shadow-[0_0_8px_currentColor]" />
            </div>
            {onShare && (
              <button
                type="button"
                aria-label={t('account.share_achievement', 'Compartir Logro')}
                onClick={(e) => {
                  e.stopPropagation();
                  onShare();
                }}
                className="hover:bg-(--accent-color) focus-visible:outline-(--accent) flex size-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:scale-105 hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
                title={t('account.share_achievement', 'Compartir Logro')}
              >
                <Share2 size={14} aria-hidden="true" />
              </button>
            )}
          </>
        ) : (
          <div
            aria-hidden="true"
            className="flex size-9 items-center justify-center rounded-full bg-white/5 text-gray-400"
          >
            <Lock size={14} />
          </div>
        )}
      </div>

      {/* Icon Container */}
      <div
        className={`relative mb-6 flex size-20 items-center justify-center rounded-3xl transition-colors duration-500 ${unlocked ? 'border border-white/15 bg-white/5 shadow-2xl group-hover:scale-110' : 'border border-white/10 bg-white/5 opacity-55 shadow-none grayscale'}`}
      >
        <div className="text-4xl" aria-hidden="true">
          {icon}
        </div>
        {unlocked && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-3xl opacity-20 blur-xl"
            style={{ backgroundColor: color }}
          />
        )}
      </div>

      {/* Text Content */}
      <div className="space-y-3">
        <h3
          className={`text-lg font-black uppercase tracking-tighter transition-colors ${unlocked ? 'text-white' : 'text-gray-300'}`}
        >
          {title}
        </h3>
        <p
          className={`mx-auto max-w-[180px] text-xs/relaxed font-medium transition-colors ${unlocked ? 'text-gray-300' : 'text-gray-400'}`}
        >
          {description}
        </p>

        {!unlocked && criteria && (
          <div className="mt-4 inline-block rounded-lg border border-white/10 bg-black/50 px-3 py-1.5">
            <p className="text-[10px] font-black uppercase italic tracking-widest text-gray-300">
              <span aria-hidden="true">🔒 </span>
              {criteria}
            </p>
          </div>
        )}
      </div>

      {/* Progress Line (Decorative) */}
      {unlocked && (
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-[2px] w-0 transition-colors duration-700 ease-out group-hover:w-full"
          style={{ backgroundColor: color }}
        />
      )}
    </div>
  );
};

export default AchievementCard;

import React, { useState } from 'react';
import { m as motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { StaffMember } from './staffData';
import { resolveUrl } from './staffData';

interface StaffSocialsProps {
  member: StaffMember;
  discordColor: string;
  isDiscordOnline: boolean;
  hoveredDiscord: string | null;
  setHoveredDiscord: (id: string | null) => void;
  isMcOnlineForMember: boolean;
}

export const StaffSocials: React.FC<Readonly<StaffSocialsProps>> = ({
  member,
  discordColor,
  isDiscordOnline,
  hoveredDiscord,
  setHoveredDiscord,
  isMcOnlineForMember,
}) => {
  const { t } = useTranslation();
  const [copiedDiscord, setCopiedDiscord] = useState(false);

  return (
    <div className="z-10 mt-auto flex flex-wrap items-center justify-center gap-2.5">
      {member.socials?.twitter && (
        <a
          href={resolveUrl(member.socials.twitter, 'twitter')}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Twitter / X de ${member.name}`}
          className="flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-colors hover:border-white/25 hover:bg-white/15 hover:text-white active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" aria-hidden="true">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
        </a>
      )}

      {member.socials?.discord && (
        <div className="relative flex items-center justify-center">
          <button
            type="button"
            aria-label={`Discord de ${member.name}`}
            className="relative flex size-10 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-colors hover:border-[#8ea1e1]/50 hover:bg-[#5865F2]/20 hover:text-[#99a5ff] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
            onMouseEnter={() => setHoveredDiscord(String(member.id))}
            onMouseLeave={() => setHoveredDiscord(null)}
            onFocus={() => setHoveredDiscord(String(member.id))}
            onBlur={() => setHoveredDiscord(null)}
            onClick={() => {
              const tag = member.socials?.discord?.split(',')[0].trim();
              if (tag) {
                navigator.clipboard.writeText(tag);
                setCopiedDiscord(true);
                setTimeout(() => setCopiedDiscord(false), 1800);
              }
            }}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18" aria-hidden="true">
              <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.125-.094.249-.192.37-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.37.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
            </svg>
            {isDiscordOnline && (
              <CheckCircle2
                size={10}
                className="absolute -bottom-0.5 -right-0.5 rounded-full border border-[#18181b] bg-[#18181b]"
                style={{ color: discordColor }}
                aria-hidden="true"
              />
            )}
          </button>
          {(hoveredDiscord === String(member.id) || copiedDiscord) && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 10, x: '-50%' }}
              animate={{ opacity: 1, scale: 1, y: 0, x: '-50%' }}
              exit={{ opacity: 0, scale: 0.9, y: 10, x: '-50%' }}
              className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-3 rounded-lg border border-white/15 bg-[#18181b] px-3 py-1.5 shadow-2xl"
            >
              <output className="whitespace-nowrap text-xs font-bold text-white">
                {copiedDiscord
                  ? t('common.copied', 'Copiado')
                  : member.socials?.discord?.split(',')[0].trim()}
              </output>
              <div className="absolute left-1/2 top-full -mt-1 size-2 -translate-x-1/2 rotate-45 border-b border-r border-white/15 bg-[#18181b]" />
            </motion.div>
          )}
        </div>
      )}

      {member.socials?.twitch && (
        <a
          href={resolveUrl(member.socials.twitch, 'twitch')}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Twitch de ${member.name}`}
          className="relative flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-colors hover:border-[#9146FF]/50 hover:bg-[#9146FF]/20 hover:text-[#c49aff] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18" aria-hidden="true">
            <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
          </svg>
          {isMcOnlineForMember && (
            <CheckCircle2
              size={10}
              className="absolute -bottom-0.5 -right-0.5 rounded-full border border-[#18181b] bg-[#18181b] text-emerald-500"
              aria-hidden="true"
            />
          )}
        </a>
      )}

      {member.socials?.youtube && (
        <a
          href={resolveUrl(member.socials.youtube, 'youtube')}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`YouTube de ${member.name}`}
          className="flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-colors hover:border-red-400/50 hover:bg-red-500/20 hover:text-red-300 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18" aria-hidden="true">
            <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
          </svg>
        </a>
      )}
    </div>
  );
};

import React from 'react';
import { m as motion } from 'framer-motion';
import { Sparkles, Hash, ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DISCORD_CHANNELS } from './staffData';

interface StaffDiscordBannerProps {
  activeChannelIdx: number;
  setActiveChannelIdx: (idx: number) => void;
}

export const StaffDiscordBanner: React.FC<Readonly<StaffDiscordBannerProps>> = ({
  activeChannelIdx,
  setActiveChannelIdx,
}) => {
  const { t } = useTranslation();

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="bg-linear-to-r relative mx-auto mt-16 max-w-6xl overflow-hidden rounded-3xl border border-[#5865F2]/35 from-[#5865F2]/20 via-slate-900/90 to-[#5865F2]/10 p-6 text-left shadow-2xl backdrop-blur-2xl sm:p-8"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[#5865F2]/30 blur-3xl"
      />

      <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
        {/* Left Column: Discord Info & Direct Button */}
        <div className="min-w-0 space-y-4 lg:col-span-6">
          <h3 className="flex flex-wrap items-center gap-2 text-2xl font-black uppercase tracking-tight text-white text-balance md:text-3xl">
            <span>{t('staff.discord_banner_title', 'La Pecerita de los Killufishies')}</span>
            <Sparkles aria-hidden="true" className="size-5 shrink-0 text-amber-400" />
          </h3>

          <p className="text-sm/relaxed text-slate-200 text-pretty">
            {t(
              'staff.discord_banner_desc',
              'Forma parte del servidor de Discord de CrystalTides SMP: conversa en vivo con el staff, revisa notas de parches, solicita soporte técnico y comparte tus creaciones artísticas.',
            )}
          </p>

          <div className="flex items-center gap-3 pt-2">
            <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-black/60 px-4 py-2">
              <div
                aria-hidden="true"
                className="size-2.5 animate-pulse rounded-full bg-emerald-500 shadow-[0_0_10px_#10b981]"
              />
              <span className="text-xs font-bold text-white">
                {t('staff.discord_active_badge', 'Comunidad Activa & Soporte 24/7')}
              </span>
            </div>
          </div>

          <div className="pt-2">
            <a
              href="https://discord.com/invite/TDmwYNnvyT"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl bg-[#5865F2] px-7 py-3.5 text-xs font-black uppercase tracking-widest text-white no-underline shadow-xl shadow-[#5865F2]/25 transition-colors duration-300 hover:bg-[#4752C4] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18" aria-hidden="true">
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.125-.094.249-.192.37-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.37.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
              </svg>
              <span>{t('staff.discord_join_cta', 'Unirme al Discord Oficial')}</span>
              <ExternalLink aria-hidden="true" className="size-3.5" />
            </a>
          </div>
        </div>

        {/* Right Column: Interactive Real Discord Channels Tab Widget */}
        <div className="min-w-0 rounded-2xl border border-white/15 bg-black/50 p-5 backdrop-blur-xl lg:col-span-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <span className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-200">
              <Hash aria-hidden="true" className="size-3.5 text-[#99a5ff]" />{' '}
              {t('staff.discord_featured_channels', 'Canales Destacados en Vivo')}
            </span>
            <span className="rounded-md border border-[#8ea1e1]/40 bg-[#5865F2]/25 px-2.5 py-0.5 text-xs font-bold text-[#b8c4ff]">
              #discord.gg/crystaltides
            </span>
          </div>

          {/* Channels Grid Tabs */}
          <div
            role="group"
            aria-label={t('staff.discord_channels_group', 'Canales de Discord')}
            className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3"
          >
            {DISCORD_CHANNELS.map((ch, idx) => (
              <button
                aria-label={t('staff.select_discord_channel', {
                  channel: ch.name,
                  defaultValue: `Canal ${ch.name}`,
                })}
                aria-pressed={activeChannelIdx === idx}
                type="button"
                key={ch.name}
                onClick={() => setActiveChannelIdx(idx)}
                className={`flex min-h-11 cursor-pointer items-center gap-1.5 truncate rounded-xl border px-3 py-2 text-left font-mono text-xs font-bold transition-colors active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) sm:min-h-10 ${
                  activeChannelIdx === idx
                    ? 'border-[#8ea1e1] bg-[#5865F2] text-white shadow-lg shadow-[#5865F2]/30'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white'
                }`}
              >
                <span aria-hidden="true" className="text-slate-300">
                  #
                </span>
                <span className="truncate">{ch.name}</span>
              </button>
            ))}
          </div>

          {/* Active Channel Details Box */}
          <div className="flex flex-col gap-1.5 rounded-xl border border-white/15 bg-slate-950/80 p-4">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-black text-[#99a5ff]">
                #{DISCORD_CHANNELS[activeChannelIdx].name}
              </span>
            </div>
            <p className="text-xs/relaxed text-slate-200 text-pretty">
              &quot;{DISCORD_CHANNELS[activeChannelIdx].desc}&quot;
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

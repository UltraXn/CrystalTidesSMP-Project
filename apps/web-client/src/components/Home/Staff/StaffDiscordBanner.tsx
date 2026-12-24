import React from 'react';
import { m as motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import AccentTitle from '../../UI/AccentTitle';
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

  const activeChannel = DISCORD_CHANNELS[activeChannelIdx];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="mt-20 grid grid-cols-1 gap-12 border-t border-white/10 pt-16 text-left lg:grid-cols-2 lg:gap-6"
    >
      <div className="min-w-0 lg:pr-10">
        <p className="text-(--accent) text-xs font-semibold uppercase tracking-wider">
          {t('staff.discord_eyebrow', 'Comunidad oficial de Discord')}
        </p>
        <h3 className="[&_em]:text-(--accent) mt-4 text-balance text-4xl/tight font-extrabold tracking-tight text-white sm:text-[50px]/[1.05]">
          <AccentTitle
            title={t('staff.discord_banner_title', 'La Pecerita de los Killufishies')}
            accent={t('staff.discord_banner_title_accent')}
          />
        </h3>
        <p className="mt-6 text-pretty text-lg/relaxed text-gray-200 sm:text-xl/relaxed">
          {t(
            'staff.discord_banner_desc',
            'Forma parte del servidor de Discord de CrystalTides SMP: conversa en vivo con el staff, revisa notas de parches, solicita soporte técnico y comparte tus creaciones artísticas.',
          )}
        </p>
        <p className="mt-5 flex items-center gap-2.5 text-[13px] font-semibold text-white">
          <span aria-hidden="true" className="size-2 rounded-full bg-emerald-500" />
          {t('staff.discord_active_badge', 'Comunidad Activa & Soporte 24/7')}
        </p>
        <a
          href="https://discord.com/invite/TDmwYNnvyT"
          target="_blank"
          rel="noopener noreferrer"
          className="bg-(--accent) focus-visible:outline-(--accent) min-h-13 focus-visible:outline-offset-3 mt-6 inline-flex items-center gap-3 rounded-xl px-7 text-[15px] font-semibold text-black transition-[transform,filter] duration-200 hover:brightness-110 focus-visible:outline-2 active:scale-[0.97]"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20" aria-hidden="true">
            <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.125-.094.249-.192.37-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.37.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
          </svg>
          <span>{t('staff.discord_join_cta', 'Unirme al Discord Oficial')}</span>
          <ArrowRight aria-hidden="true" className="size-4" />
        </a>
      </div>

      <div className="min-w-0">
        <h4 className="pb-4 text-lg font-semibold text-white">
          {t('staff.discord_featured_channels', 'Canales destacados')}
        </h4>

        <div
          role="group"
          aria-label={t('staff.discord_channels_group', 'Canales de Discord')}
          className="grid grid-cols-1 gap-2 sm:grid-cols-2"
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
              className={`focus-visible:outline-(--accent) min-h-13 flex min-w-0 cursor-pointer items-center gap-3 rounded-xl px-4 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 ${
                activeChannelIdx === idx
                  ? 'bg-(--accent)/18 text-(--accent)'
                  : 'text-white hover:bg-white/5'
              }`}
            >
              <span aria-hidden="true" className="text-(--accent)">
                #
              </span>
              <span className="truncate">{ch.name}</span>
            </button>
          ))}
        </div>

        <div className="bg-(--surface-medium) mt-5 rounded-3xl border border-white/15 p-5 sm:p-6">
          <p className="text-(--accent) text-[15px] font-semibold">#{activeChannel.name}</p>
          <p className="mt-2 text-pretty text-xl/snug font-medium italic text-white sm:text-2xl/snug">
            &quot;{t(`staff.discord_channel_desc.${activeChannelIdx}`, activeChannel.desc)}&quot;
          </p>
        </div>
      </div>
    </motion.div>
  );
};

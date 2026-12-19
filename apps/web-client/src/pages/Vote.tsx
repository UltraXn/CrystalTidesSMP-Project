import { useCopyText } from '../hooks/useCopyText';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Vote as VoteIcon, ExternalLink, Copy, Check, Trophy } from 'lucide-react';
import Section from '../components/Layout/Section';
import { useSEO } from '../hooks/useSEO';

interface VotePortal {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly rewardKey: string;
  readonly cooldown: string;
}

const SERVER_IP = 'mc.crystaltidessmp.net';

const VOTE_PORTALS: readonly VotePortal[] = [
  {
    id: 'namemc',
    name: 'NameMC',
    url: `https://namemc.com/server/${SERVER_IP}`,
    rewardKey: 'vote.reward_namemc',
    cooldown: '1x',
  },
];

export default function Vote() {
  const { t } = useTranslation();
  const { copy, copied, failed } = useCopyText();

  useSEO({
    title: t('seo.vote.title'),
    description: t('seo.vote.description'),
    keywords: t('seo.vote.keywords'),
    canonical: 'https://crystaltidessmp.net/vote',
  });

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-24 sm:px-6">
      <Section title={t('vote.title', 'Vota por CrystalTides SMP')} headingLevel="h1">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <p className="text-base/relaxed text-gray-300 md:text-lg">{t('vote.subtitle')}</p>

          <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-[#89d9d1]/30 bg-black/50 px-5 py-3 backdrop-blur-md">
            <span className="text-xs font-black uppercase tracking-widest text-[#89d9d1]">
              Java 1.21+
            </span>
            <code className="font-mono text-sm font-bold text-white">{SERVER_IP}</code>
            <button
              type="button"
              aria-live="polite"
              onClick={() => void copy(SERVER_IP)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#89d9d1] px-3 py-1.5 text-xs font-black uppercase tracking-wider text-black transition-colors hover:bg-[#72cac2]"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? t('hero.copied', '¡COPIADO!') : t('hero.copy_ip', 'COPIAR IP')}
            </button>
            {failed && (
              <span role="alert" className="text-sm text-rose-200">
                {t('hero.copy_failed')}
              </span>
            )}
          </div>
        </div>

        {/* Voting Portals Grid */}
        <div className="mx-auto grid w-full max-w-xl gap-4">
          {VOTE_PORTALS.map((portal, index) => (
            <a
              key={portal.id}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:bg-white/4 group flex flex-col justify-between rounded-2xl border border-white/10 bg-black/40 p-6 no-underline backdrop-blur-md transition-colors hover:border-[#89d9d1]/50"
            >
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#89d9d1]/30 bg-[#89d9d1]/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-[#89d9d1]">
                    <VoteIcon size={12} />
                    {t('vote.portal_badge', 'Portal')} #{index + 1}
                  </span>
                  <span className="text-[11px] font-bold text-gray-500">{portal.cooldown}</span>
                </div>
                <h3 className="text-xl font-black text-white transition-colors group-hover:text-[#89d9d1]">
                  {portal.name}
                </h3>
                <p className="mt-2 text-xs text-gray-400">{t(portal.rewardKey)}</p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs font-black uppercase tracking-wider text-[#89d9d1]">
                <span>{t('vote.vote_now', 'Votar Ahora')}</span>
                <ExternalLink
                  size={15}
                  className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </div>
            </a>
          ))}
        </div>

        {/* Link to Rankings */}
        <div className="bg-white/3 mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 p-6">
          <div className="flex items-center gap-3">
            <Trophy className="text-amber-400" size={24} />
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-white">
                {t('vote.rankings_cta_title', '¿Quieres ver a los jugadores más activos?')}
              </h3>
              <p className="text-xs text-gray-400">
                {t(
                  'vote.rankings_cta_desc',
                  'Explora el ranking global por tiempo jugado, economía y combate.',
                )}
              </p>
            </div>
          </div>
          <Link
            to="/rankings"
            className="inline-flex items-center gap-2 rounded-xl bg-[#89d9d1] px-5 py-2.5 text-xs font-black uppercase tracking-widest text-black no-underline transition-colors hover:bg-[#72cac2]"
          >
            {t('vote.view_rankings', 'Ver Rankings')}
          </Link>
        </div>
      </Section>
    </div>
  );
}

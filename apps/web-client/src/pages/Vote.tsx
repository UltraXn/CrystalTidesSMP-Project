import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
  Vote as VoteIcon,
  ExternalLink,
  Copy,
  Check,
  Gift,
  Flame,
  Sparkles,
  Trophy,
} from 'lucide-react';
import Section from '../components/Layout/Section';
import { useSEO } from '../hooks/useSEO';

interface VotePortal {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly rewardKey: string;
  readonly defaultReward: string;
  readonly cooldown: string;
}

const SERVER_IP = 'mc.crystaltidessmp.net';

const VOTE_PORTALS: readonly VotePortal[] = [
  {
    id: 'minecraft-mp',
    name: 'Minecraft-MP',
    url: 'https://minecraft-mp.com/',
    rewardKey: 'vote.reward_standard',
    defaultReward: '+150 KilluCoins + 1 Llave de Voto',
    cooldown: '24h',
  },
  {
    id: 'planetminecraft',
    name: 'PlanetMinecraft',
    url: 'https://www.planetminecraft.com/servers/',
    rewardKey: 'vote.reward_standard',
    defaultReward: '+150 KilluCoins + 1 Llave de Voto',
    cooldown: '24h',
  },
  {
    id: 'namemc',
    name: 'NameMC',
    url: `https://namemc.com/server/${SERVER_IP}`,
    rewardKey: 'vote.reward_namemc',
    defaultReward: 'Insignia de Comunidad + Bonus Mensual',
    cooldown: '1x',
  },
  {
    id: 'topg',
    name: 'TopG',
    url: 'https://topg.org/minecraft-servers/',
    rewardKey: 'vote.reward_standard',
    defaultReward: '+150 KilluCoins + 1 Llave de Voto',
    cooldown: '12h',
  },
  {
    id: 'minecraftservers',
    name: 'MinecraftServers.org',
    url: 'https://minecraftservers.org/',
    rewardKey: 'vote.reward_standard',
    defaultReward: '+150 KilluCoins + 1 Llave de Voto',
    cooldown: '24h',
  },
];

export default function Vote() {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  useSEO({
    title: 'Votar por CrystalTides SMP — Recompensas Diarias | Minecraft Java 1.21+',
    description:
      'Vota diariamente por CrystalTides SMP (Minecraft Java 1.21+) y gana KilluCoins, llaves cosméticas Gacha y premios de racha mensual.',
    keywords:
      'votar servidor minecraft, recompensas minecraft, killucoins gratis, crystaltides vote, minecraft java 1.21',
    canonical: 'https://crystaltidessmp.net/vote',
  });

  const handleCopyIp = () => {
    navigator.clipboard.writeText(SERVER_IP);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-24 sm:px-6">
      <Section title={t('vote.title', 'Vota por CrystalTides SMP')} headingLevel="h1">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <p className="text-base/relaxed text-gray-300 md:text-lg">
            {t(
              'vote.subtitle',
              'Apoya el crecimiento del servidor votando cada día en los portales oficiales. Recibe KilluCoins y recompensas cosméticas directamente en tu cuenta Java 1.21+.',
            )}
          </p>

          <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-[#89d9d1]/30 bg-black/50 px-5 py-3 backdrop-blur-md">
            <span className="text-xs font-black uppercase tracking-widest text-[#89d9d1]">
              Java 1.21+
            </span>
            <code className="font-mono text-sm font-bold text-white">{SERVER_IP}</code>
            <button
              type="button"
              onClick={handleCopyIp}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#89d9d1] px-3 py-1.5 text-xs font-black uppercase tracking-wider text-black transition-colors hover:bg-[#72cac2]"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? t('hero.copied', '¡COPIADO!') : t('hero.copy_ip', 'COPIAR IP')}
            </button>
          </div>
        </div>

        {/* Rewards Summary Cards */}
        <div className="mb-12 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-black/40 p-6 backdrop-blur-md">
            <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-[#89d9d1]/15 text-[#89d9d1]">
              <Gift size={20} />
            </div>
            <h2 className="text-sm font-black uppercase tracking-wider text-white">
              {t('vote.perk_coins_title', 'KilluCoins Diarios')}
            </h2>
            <p className="mt-1.5 text-xs/relaxed text-gray-400">
              {t(
                'vote.perk_coins_desc',
                'Cada voto suma KilluCoins automáticos para usar en el Gacha cosmético y economía del servidor.',
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/40 p-6 backdrop-blur-md">
            <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-400">
              <Flame size={20} />
            </div>
            <h2 className="text-sm font-black uppercase tracking-wider text-white">
              {t('vote.perk_streak_title', 'Bonus de Racha')}
            </h2>
            <p className="mt-1.5 text-xs/relaxed text-gray-400">
              {t(
                'vote.perk_streak_desc',
                'Vota 7 días consecutivos para desbloquear tiradas Gacha extra y títulos cosméticos exclusivos.',
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/40 p-6 backdrop-blur-md">
            <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-purple-400/15 text-purple-400">
              <Sparkles size={20} />
            </div>
            <h2 className="text-sm font-black uppercase tracking-wider text-white">
              {t('vote.perk_eula_title', '100% Anti-P2W')}
            </h2>
            <p className="mt-1.5 text-xs/relaxed text-gray-400">
              {t(
                'vote.perk_eula_desc',
                'Todas las recompensas son cosméticas o de progreso justo, respetando las normas de Mojang EULA.',
              )}
            </p>
          </div>
        </div>

        {/* Voting Portals Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                <p className="mt-2 text-xs text-gray-400">
                  {t(portal.rewardKey, portal.defaultReward)}
                </p>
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

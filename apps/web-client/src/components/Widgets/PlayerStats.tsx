import { m as Motion } from 'framer-motion';
import {
  Skull,
  Crosshair,
  Box,
  Layers,
  Trophy,
  Clock,
  Calendar,
  Ghost,
  AlertTriangle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LoadingRegion, StatBones } from '../Skeletons/SkeletonBlocks';

const MotionDiv = Motion.div;

interface PlayerStatsData {
  rank?: string;
  rank_image?: string;
  money: string | number;
  playtime: string;
  member_since: string;
  kills: string | number;
  mob_kills: string | number;
  deaths: string | number;
  /** Null when nobody measures them. */
  blocks_mined: string | number | null;
  blocks_placed: string | number | null;
}

function getRankFallbackImage(rank: string): string | null {
  const r = rank.toLowerCase();
  if (r.includes('miembro') || r.includes('default')) return '/ranks/user.png';
  if (r.includes('donador')) return '/ranks/rank-donador.png';
  if (r.includes('fundador')) return '/ranks/rank-fundador.png';
  if (r.includes('killuwu')) return '/ranks/rank-killu.png';
  if (r.includes('neroferno')) return '/ranks/rank-neroferno.png';
  if (r.includes('developer')) return '/ranks/developer.png';
  return null;
}

function renderRankBadge(statsData: PlayerStatsData): React.ReactNode {
  if (statsData.rank_image) {
    return (
      <img
        src={`/ranks/${statsData.rank_image}`}
        alt={statsData.rank ?? 'Rank'}
        className="max-h-full w-auto object-contain [image-rendering:pixelated]"
      />
    );
  }

  const fallback = getRankFallbackImage(statsData.rank ?? '');
  if (fallback) {
    return (
      <img
        src={fallback}
        alt={statsData.rank ?? 'Rank'}
        className="max-h-full w-auto object-contain [image-rendering:pixelated]"
      />
    );
  }

  return (
    <span className="text-sm font-black uppercase tracking-tighter text-white">
      {statsData.rank}
    </span>
  );
}

interface PlayerStatsProps {
  statsData: PlayerStatsData | null;
  loading: boolean;
  error: unknown;
}

export default function PlayerStats({ statsData, loading, error }: Readonly<PlayerStatsProps>) {
  const { t } = useTranslation();

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-3xl border border-red-500/35 bg-red-500/15 p-8 text-center"
      >
        <p className="inline-flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest text-red-300">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>{t('account.stats.error')}</span>
        </p>
      </div>
    );
  }

  if (loading || !statsData) {
    return (
      <LoadingRegion label={t('account.stats.loading')}>
        <StatBones count={9} className="md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" />
      </LoadingRegion>
    );
  }

  return (
    <div className="animate-fade-in space-y-8">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <StatItem
          icon={<Trophy />}
          label={t('account.overview.rank')}
          value={renderRankBadge(statsData)}
          color="#f1c40f"
        />

        {/* Money Card */}
        <StatItem
          icon={
            <img
              src="/images/killucoin.png"
              alt="Coin"
              className="size-8 object-contain [image-rendering:pixelated]"
            />
          }
          label={t('account.overview.coins')}
          value={statsData.money}
          color="#f1c40f"
        />

        {/* Playtime Card */}
        <StatItem
          icon={<Clock />}
          label={t('account.overview.playtime')}
          value={statsData.playtime}
          color="#3498db"
        />

        {/* Join Date Card */}
        <StatItem
          icon={<Calendar />}
          label={t('account.stats.member_since')}
          value={statsData.member_since}
          color="#9b59b6"
        />

        {/* Combat & Work Stats */}
        <StatItem
          icon={<Crosshair />}
          label={t('account.stats.kills')}
          value={statsData.kills}
          color="#e74c3c"
        />
        <StatItem
          icon={<Ghost />}
          label={t('account.stats.mob_kills')}
          value={statsData.mob_kills}
          color="#e67e22"
        />
        <StatItem
          icon={<Skull />}
          label={t('account.stats.deaths')}
          value={statsData.deaths}
          color="#7f8c8d"
        />
        <StatItem
          icon={<Box />}
          label={t('account.stats.mined')}
          value={statsData.blocks_mined ?? t('account.stats.no_data')}
          color="#8e44ad"
        />
        <StatItem
          icon={<Layers />}
          label={t('account.stats.placed')}
          value={statsData.blocks_placed ?? t('account.stats.no_data')}
          color="#2ecc71"
        />
      </div>
    </div>
  );
}

interface StatItemProps {
  icon: React.ReactNode;
  label: string;
  value: string | number | React.ReactNode;
  color: string;
}

function StatItem({ icon, label, value, color }: Readonly<StatItemProps>) {
  return (
    <MotionDiv
      className="rounded-4xl group relative flex flex-col items-center border border-white/15 bg-white/5 p-8 backdrop-blur-3xl transition-[transform,border-color,background-color] duration-200 hover:-translate-y-1 hover:border-white/25 hover:bg-white/10"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.02 }}
      transition={{ duration: 0.3 }}
    >
      <div
        aria-hidden="true"
        className="mb-6 flex size-16 items-center justify-center rounded-2xl transition-transform group-hover:scale-110"
        style={{ backgroundColor: `${color}18`, color: color }}
      >
        <div className="text-2xl drop-shadow-2xl">{icon}</div>
      </div>

      <div className="space-y-1 text-center">
        <div className="flex h-8 items-center justify-center">
          {value !== null && typeof value === 'object' ? (
            <div className="flex max-h-full items-center justify-center">{value}</div>
          ) : (
            <span className="text-2xl font-black uppercase tabular-nums tracking-tighter text-white">
              {value ?? '—'}
            </span>
          )}
        </div>
        <span className="block text-xs font-black uppercase tracking-[0.2em] text-gray-300">
          {label}
        </span>
      </div>
    </MotionDiv>
  );
}

import { useQuery } from '@tanstack/react-query';
import { m as motion, AnimatePresence } from 'framer-motion';
import { Users, Cpu, AlertTriangle, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import ServerStatusCard, { ServerStatusData } from '../components/Server/ServerStatusCard';
import StatusSkeleton from '../components/Home/skeletons/StatusSkeleton';
import { useSEO } from '../hooks/useSEO';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
const SERVER_IP = 'mc.crystaltidessmp.net';

function getLatencyColor(latency?: number | null): string {
  if (latency == null) return 'text-slate-300';
  if (latency <= 100) return 'text-emerald-400';
  if (latency < 200) return 'text-amber-300';
  return 'text-red-400';
}

interface StatusPlayersProps {
  players?: {
    online: number;
    sample?: Array<{ id: string; name: string }>;
  };
  t: TFunction;
}

function StatusPlayers({ players, t }: Readonly<StatusPlayersProps>) {
  const playerCount = players?.online ?? 0;
  const sample = players?.sample;

  return (
    <section className="min-w-0 rounded-2xl border border-white/15 bg-slate-950/60 p-6 backdrop-blur-md">
      <h2 className="mb-4 flex items-center gap-2 text-balance text-xl font-bold text-white">
        <Users aria-hidden="true" className="text-(--accent) size-5 shrink-0" />
        <span>{t('status.online_players')}</span>
      </h2>

      {sample && sample.length > 0 ? (
        <ul className="flex flex-wrap gap-3">
          {sample.map((p) => (
            <li
              key={p.name}
              className="flex min-w-0 items-center gap-2.5 rounded-lg border border-white/15 bg-black/35 px-3 py-2"
            >
              <img
                src={`https://minotar.net/helm/${p.name}/24.png`}
                alt={p.name}
                width={24}
                height={24}
                loading="lazy"
                decoding="async"
                className="size-6 shrink-0 rounded-sm"
              />
              <span className="truncate text-sm font-medium text-white">{p.name}</span>
            </li>
          ))}
          {sample.length < playerCount && (
            <li className="flex items-center px-3 py-2 text-sm italic tabular-nums text-slate-300">
              + {playerCount - sample.length} {t('status.more')}...
            </li>
          )}
        </ul>
      ) : (
        <p className="text-pretty text-sm italic text-slate-300">
          {playerCount === 0 ? t('status.no_players') : t('status.list_unavailable')}
        </p>
      )}
    </section>
  );
}

interface StatusTechInfoProps {
  latency?: number | null;
  t: TFunction;
}

function StatusTechInfo({ latency, t }: Readonly<StatusTechInfoProps>) {
  const latencyColor = getLatencyColor(latency);

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-white/15 bg-slate-950/60 p-6 backdrop-blur-md">
      <h2 className="flex items-center gap-2 text-balance text-xl font-bold text-white">
        <Cpu aria-hidden="true" className="size-5 shrink-0 text-sky-400" />
        <span>{t('status.tech_info')}</span>
      </h2>
      <dl className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/35 p-3">
          <dt className="text-sm text-slate-300">{t('status.latency')}</dt>
          <dd className={`font-mono text-sm font-bold tabular-nums ${latencyColor}`}>
            {latency != null ? `${Math.round(latency)}ms` : '--'}
          </dd>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/35 p-3">
          <dt className="text-sm text-slate-300">{t('status.mode')}</dt>
          <dd className="text-sm font-semibold text-white">
            {t('status.mode_val', 'Survival Custom')}
          </dd>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/35 p-3">
          <dt className="text-sm text-slate-300">{t('status.platform')}</dt>
          <dd className="text-sm font-semibold text-white">
            {t('status.platform_val', 'Java & Bedrock')}
          </dd>
        </div>
      </dl>
    </section>
  );
}

export default function Status() {
  const { t } = useTranslation();

  useSEO({
    title: 'Estado del Servidor en Tiempo Real | CrystalTides SMP',
    description:
      'Consulta en tiempo real los jugadores conectados, latencia y estado online de CrystalTides SMP (mc.crystaltidessmp.net — Minecraft Java 1.21+).',
    keywords:
      'estado servidor minecraft, players online crystaltides, ip crystaltides, minecraft java 1.21',
    canonical: 'https://crystaltidessmp.net/status',
  });

  const {
    data: status = null,
    isLoading: loading,
    isError,
    refetch,
  } = useQuery<ServerStatusData | null>({
    queryKey: ['serverStatusLive'],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/server/status/live`);
      if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
      const contentType = res.headers.get('content-type');
      if (contentType?.includes('application/json')) {
        return await res.json();
      }
      return null;
    },
    refetchInterval: 15000,
  });

  if (loading) {
    return <StatusSkeleton />;
  }

  const isOnline = status?.online ?? false;

  return (
    <div className="page-container mx-auto max-w-[1000px] px-4 pb-12 pt-28 sm:pt-32">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-12 text-center"
      >
        <h1 className="mb-4 text-balance text-[clamp(2rem,1.4rem+2.5vw,3rem)] font-black tracking-tight text-white">
          {t('status.title')}
        </h1>
        <p className="mx-auto max-w-[60ch] text-pretty text-base text-slate-300">
          {t('status.subtitle')}
        </p>
      </motion.div>

      {/* Main Status Card */}
      <ServerStatusCard status={status} serverIp={SERVER_IP} />

      {isError && (
        <div
          role="alert"
          className="mt-6 flex flex-col items-center justify-between gap-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 text-center sm:flex-row sm:text-start"
        >
          <div className="flex items-center gap-3 text-amber-200">
            <AlertTriangle size={20} aria-hidden="true" className="shrink-0" />
            <span className="text-sm font-semibold">
              {t('status.fetch_error', 'No se pudo consultar el estado en tiempo real.')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="focus-visible:outline-(--accent) inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/20 px-4 py-2 text-xs font-bold uppercase tracking-wider text-amber-100 transition-colors hover:bg-amber-500/30 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
          >
            <RefreshCw size={14} aria-hidden="true" />
            {t('common.retry', 'Reintentar')}
          </button>
        </div>
      )}

      {/* Players Grid */}
      <AnimatePresence>
        {isOnline && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2"
          >
            <StatusPlayers players={status?.players} t={t} />
            <StatusTechInfo latency={status?.latency} t={t} />
          </motion.div>
        )}
      </AnimatePresence>

      {!isOnline && !isError && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-6 rounded-xl border border-red-500/35 bg-red-500/10 p-8 text-center"
        >
          <h2 className="mb-2 text-balance text-xl font-bold text-red-300">
            {t('status.offline_title')}
          </h2>
          <p className="mx-auto max-w-[55ch] text-pretty text-slate-300">
            {t('status.offline_desc')}
          </p>
        </motion.div>
      )}
    </div>
  );
}

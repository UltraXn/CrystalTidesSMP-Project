import { useQuery } from '@tanstack/react-query';
import { m as motion, AnimatePresence } from 'framer-motion';
import { Users, Cpu } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import ServerStatusCard, { ServerStatusData } from '../components/Server/ServerStatusCard';
import StatusSkeleton from '../components/Home/skeletons/StatusSkeleton';
import { useSEO } from '../hooks/useSEO';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
const SERVER_IP = 'mc.crystaltidessmp.net'; // Display IP

function getLatencyColor(latency?: number | null): string {
  if (latency == null) return 'text-gray-400';
  if (latency <= 100) return 'text-green-400';
  if (latency < 200) return 'text-yellow-400';
  return 'text-red-400';
}

interface StatusPlayersProps {
  players?: {
    online: number;
    sample?: Array<{ id: string; name: string }>;
  };
  t: (key: string) => string;
}

function StatusPlayers({ players, t }: Readonly<StatusPlayersProps>) {
  const playerCount = players?.online ?? 0;
  const sample = players?.sample;

  return (
    <div
      style={{
        background: 'rgba(20, 20, 25, 0.4)',
        border: '1px solid rgba(255,255,255,0.05)',
        borderRadius: '16px',
        padding: '1.5rem',
      }}
    >
      <h3 className="mb-4 flex items-center gap-2 text-xl font-bold">
        <Users className="text-accent" /> {t('status.online_players')}
      </h3>

      {sample && sample.length > 0 ? (
        <div className="flex flex-wrap gap-3">
          {sample.map((p) => (
            <div
              key={p.name}
              className="flex items-center gap-2 rounded-lg border border-white/5 bg-black/20 px-3 py-2"
            >
              <img
                src={`https://minotar.net/helm/${p.name}/24.png`}
                alt={p.name}
                className="rounded-sm"
              />
              <span className="text-sm font-medium">{p.name}</span>
            </div>
          ))}
          {sample.length < playerCount && (
            <div className="px-3 py-2 text-sm italic text-gray-500">
              + {playerCount - sample.length} {t('status.more')}...
            </div>
          )}
        </div>
      ) : (
        <p className="italic text-gray-500">
          {playerCount === 0 ? t('status.no_players') : t('status.list_unavailable')}
        </p>
      )}
    </div>
  );
}

interface StatusTechInfoProps {
  latency?: number | null;
  t: (key: string) => string;
}

function StatusTechInfo({ latency, t }: Readonly<StatusTechInfoProps>) {
  const latencyColor = getLatencyColor(latency);

  return (
    <div
      style={{
        background: 'rgba(20, 20, 25, 0.4)',
        border: '1px solid rgba(255,255,255,0.05)',
        borderRadius: '16px',
        padding: '1.5rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
      }}
    >
      <h3 className="mb-4 flex items-center gap-2 text-xl font-bold">
        <Cpu className="text-blue-400" /> {t('status.tech_info')}
      </h3>
      <div className="space-y-3">
        <div className="flex justify-between rounded-lg bg-black/20 p-3">
          <span className="text-gray-400">{t('status.latency')}</span>
          <span className={`font-mono ${latencyColor}`}>
            {latency != null ? `${Math.round(latency)}ms` : '--'}
          </span>
        </div>
        <div className="flex w-full items-center justify-between rounded-lg bg-black/20 p-3">
          <span className="text-gray-400">{t('status.mode')}</span>
          <span className="font-medium text-white">{t('status.mode_val')}</span>
        </div>
        <div className="flex w-full items-center justify-between rounded-lg bg-black/20 p-3">
          <span className="text-gray-400">{t('status.platform')}</span>
          <span className="font-medium text-white">{t('status.platform_val')}</span>
        </div>
      </div>
    </div>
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

  const { data: status = null, isLoading: loading } = useQuery<ServerStatusData | null>({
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
    <div
      className="page-container"
      style={{ maxWidth: '1000px', margin: '0 auto', padding: '8rem 1rem 2rem' }}
    >
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-12 text-center"
      >
        <h1 className="gradient-text mb-4 text-4xl font-bold md:text-5xl">{t('status.title')}</h1>
        <p className="text-gray-400">{t('status.subtitle')}</p>
      </motion.div>

      {/* Main Status Log */}
      <ServerStatusCard status={status} serverIp={SERVER_IP} />

      {/* Players Grid */}
      <AnimatePresence>
        {isOnline && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 gap-6 md:grid-cols-2"
          >
            <StatusPlayers players={status?.players} t={t} />
            <StatusTechInfo latency={status?.latency} t={t} />
          </motion.div>
        )}
      </AnimatePresence>

      {!isOnline && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-8 text-center"
        >
          <h3 className="mb-2 text-xl font-bold text-red-400">{t('status.offline_title')}</h3>
          <p className="text-gray-400">{t('status.offline_desc')}</p>
        </motion.div>
      )}
    </div>
  );
}

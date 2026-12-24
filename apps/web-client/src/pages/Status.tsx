import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { z } from 'zod';
import ServerStatusCard, { ServerStatusData } from '../components/Server/ServerStatusCard';
import StatusSkeleton from '../components/Home/skeletons/StatusSkeleton';
import PageHeader from '../components/Layout/PageHeader';
import { ASIDE_GRID, EYEBROW, NOTICE, PAGE_WIDTH } from '../components/Layout/pageStyles';
import LoadError from '../components/UI/LoadError';
import { SERVER_ADDRESS } from '../config/server';
import { useSEO } from '../hooks/useSEO';
import { apiRequest } from '../services/apiClient';

const liveStatusSchema = z.object({
  online: z.boolean(),
  motd: z.string(),
  version: z.string(),
  players: z.object({
    online: z.number(),
    max: z.number(),
    sample: z.array(z.object({ id: z.string(), name: z.string() })),
  }),
  latency: z.number().optional(),
});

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
    <section className="min-w-0">
      <h2 className={`${EYEBROW} text-(--accent) mb-4`}>{t('status.online_players')}</h2>

      {sample && sample.length > 0 ? (
        <ul className="flex flex-wrap gap-3">
          {sample.map((p) => (
            <li
              key={p.name}
              className="flex min-w-0 items-center gap-2.5 rounded-xl border border-white/10 px-3 py-2"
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
        <p className="text-pretty text-base text-gray-300">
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

  const rows = [
    [t('status.latency'), latency != null ? `${Math.round(latency)}ms` : '--', latencyColor],
    [t('status.mode'), t('status.mode_val', 'Survival Custom'), 'text-white'],
    [t('status.platform'), t('status.platform_val', 'Java & Bedrock'), 'text-white'],
  ];

  return (
    <section className="min-w-0">
      <h2 className={`${EYEBROW} text-(--accent) mb-1`}>{t('status.tech_info')}</h2>
      <dl>
        {rows.map(([label, value, color]) => (
          <div
            key={label}
            className="border-white/8 flex flex-wrap items-center justify-between gap-2 border-b py-3.5"
          >
            <dt className="text-sm text-gray-400">{label}</dt>
            <dd className={`text-sm font-semibold tabular-nums ${color}`}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function Status() {
  const { t } = useTranslation();

  useSEO({
    title: t('seo.status.title'),
    description: t('seo.status.description'),
    keywords: t('seo.status.keywords'),
    canonical: 'https://crystaltidessmp.net/status',
  });

  const {
    data: status = null,
    isLoading: loading,
    isError,
    refetch,
  } = useQuery<ServerStatusData>({
    queryKey: ['serverStatusLive'],
    queryFn: ({ signal }) =>
      apiRequest('/server/status/live', liveStatusSchema, { auth: 'public', signal }),
    refetchInterval: 15000,
  });

  if (loading) {
    return <StatusSkeleton />;
  }

  const isOnline = status?.online ?? false;

  return (
    <div>
      <PageHeader
        title={t('status.title')}
        accent={t('status.title_accent')}
        subtitle={t('status.subtitle')}
      />

      <div className={`${PAGE_WIDTH} ${ASIDE_GRID} py-14 md:py-20`}>
        <div>
          <img
            src="/images/server_icon.png"
            alt=""
            width={208}
            height={208}
            className="size-40 rounded-2xl object-cover lg:size-52"
          />
        </div>

        <div className="min-w-0 space-y-10">
          <ServerStatusCard status={status} serverIp={SERVER_ADDRESS} />

          {isError && (
            <LoadError message={t('status.fetch_error')} onRetry={() => void refetch()} />
          )}

          {isOnline && (
            <div className="grid gap-10 md:grid-cols-2">
              <StatusPlayers players={status?.players} t={t} />
              <StatusTechInfo latency={status?.latency} t={t} />
            </div>
          )}

          {!isOnline && !isError && (
            <div className={`${NOTICE} border-red-400/70`}>
              <h2 className="text-lg font-semibold text-red-400">{t('status.offline_title')}</h2>
              <p className="mt-2 max-w-[65ch] text-pretty text-base text-gray-200">
                {t('status.offline_desc')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

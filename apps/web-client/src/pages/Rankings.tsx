import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Trophy, Clock, Coins, Swords, Skull, Search, Crown } from 'lucide-react';
import Section from '../components/Layout/Section';
import Loader from '../components/UI/Loader';
import { useSEO } from '../hooks/useSEO';
import { API_URL } from '../utils/apiConfig';

type LeaderboardCategory = 'playtime' | 'money' | 'kills' | 'mob_kills';

interface LeaderboardEntry {
  rank: number;
  username: string;
  uuid: string;
  value: number;
  formattedValue: string;
}

interface LeaderboardResponse {
  success: boolean;
  data?: {
    category: LeaderboardCategory;
    limit: number;
    entries: LeaderboardEntry[];
  };
}

const CATEGORIES: ReadonlyArray<{
  id: LeaderboardCategory;
  labelKey: string;
  defaultLabel: string;
  icon: typeof Clock;
}> = [
  { id: 'playtime', labelKey: 'rankings.cat_playtime', defaultLabel: 'Tiempo Jugado', icon: Clock },
  { id: 'money', labelKey: 'rankings.cat_money', defaultLabel: 'Economía', icon: Coins },
  { id: 'kills', labelKey: 'rankings.cat_kills', defaultLabel: 'PvP Kills', icon: Swords },
  { id: 'mob_kills', labelKey: 'rankings.cat_mobs', defaultLabel: 'Caza de Mobs', icon: Skull },
];

const PODIUM_STYLES = [
  'border-amber-400/50 bg-amber-400/10 text-amber-300',
  'border-slate-300/40 bg-slate-300/10 text-slate-200',
  'border-orange-500/40 bg-orange-500/10 text-orange-300',
] as const;

async function fetchLeaderboard(category: LeaderboardCategory): Promise<LeaderboardEntry[]> {
  const res = await fetch(`${API_URL}/player-stats/leaderboard?category=${category}&limit=25`);
  if (!res.ok) throw new Error('Leaderboard unavailable');
  const json = (await res.json()) as LeaderboardResponse;
  if (!json.success || !Array.isArray(json.data?.entries)) throw new Error('Invalid leaderboard');
  return json.data.entries;
}

export default function Rankings() {
  const { t } = useTranslation();
  const [category, setCategory] = useState<LeaderboardCategory>('playtime');
  const [search, setSearch] = useState('');

  useSEO({
    title: t('seo.rankings.title'),
    description: t('seo.rankings.description'),
    keywords: t('seo.rankings.keywords'),
    canonical: 'https://crystaltidessmp.net/rankings',
  });

  const {
    data: entries = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<LeaderboardEntry[]>({
    queryKey: ['leaderboard', category],
    queryFn: () => fetchLeaderboard(category),
    staleTime: 60_000,
  });

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((entry) => entry.username.toLowerCase().includes(q));
  }, [entries, search]);

  const podium = useMemo(() => entries.slice(0, 3), [entries]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-24 sm:px-6">
      <Section title={t('rankings.title', 'Rankings Globales')} headingLevel="h1">
        <p className="mx-auto mb-10 max-w-2xl text-center text-sm/relaxed text-gray-300 md:text-base">
          {t(
            'rankings.subtitle',
            'Clasificación en vivo de los mejores aventureros de CrystalTides SMP (Minecraft Java 1.21+). Haz clic en cualquier jugador para ver su perfil 3D.',
          )}
        </p>

        {/* Category Tabs + Search */}
        <div className="mb-10 flex flex-col items-center justify-between gap-4 md:flex-row">
          <div className="flex flex-wrap justify-center gap-2">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setCategory(cat.id)}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-black uppercase tracking-wider transition-colors ${
                    isActive
                      ? 'border-[#89d9d1] bg-[#89d9d1] text-black'
                      : 'border-white/10 bg-black/40 text-gray-300 hover:border-[#89d9d1]/50 hover:text-white'
                  }`}
                >
                  <Icon size={15} />
                  {t(cat.labelKey, cat.defaultLabel)}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-64">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('rankings.search_placeholder', 'Buscar jugador...')}
              aria-label={t('rankings.search_placeholder', 'Buscar jugador...')}
              className="w-full rounded-xl border border-white/10 bg-black/50 py-2.5 pl-10 pr-4 text-xs text-white placeholder-gray-500 focus:border-[#89d9d1] focus:outline-none"
            />
          </div>
        </div>

        {isLoading && (
          <div className="flex justify-center py-20">
            <Loader />
          </div>
        )}

        {isError && (
          <div role="alert" className="py-10 text-center">
            <p>{t('rankings.error')}</p>
            <button
              type="button"
              className="mt-4 min-h-11 px-4 underline"
              onClick={() => void refetch()}
            >
              {t('common.retry')}
            </button>
          </div>
        )}
        {!isError && !isLoading && entries.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 bg-black/30 px-6 py-20 text-center">
            <Trophy size={44} className="mb-4 text-white/20" />
            <h2 className="text-lg font-black text-white">
              {t('rankings.empty_title', 'Aún no hay estadísticas registradas')}
            </h2>
            <p className="mt-2 max-w-md text-xs text-gray-400">
              {t(
                'rankings.empty_desc',
                'Los rankings se sincronizan automáticamente con el servidor Minecraft Java 1.21+ en cuanto los jugadores acumulen actividad.',
              )}
            </p>
          </div>
        )}

        {!isLoading && entries.length > 0 && (
          <>
            {/* Top 3 Podium */}
            {!search.trim() && podium.length > 0 && (
              <div className="mb-10 grid grid-cols-1 gap-4 md:grid-cols-3">
                {podium.map((player, idx) => (
                  <Link
                    key={player.uuid || player.username}
                    to={`/u/${encodeURIComponent(player.username)}`}
                    className={`group flex flex-col items-center rounded-3xl border p-6 text-center no-underline backdrop-blur-md transition-transform hover:-translate-y-1 ${
                      PODIUM_STYLES[idx] ?? 'border-white/10 bg-black/40 text-white'
                    }`}
                  >
                    <div className="mb-3 flex items-center gap-1.5 text-xs font-black uppercase tracking-widest">
                      <Crown size={15} /> #{player.rank}
                    </div>
                    <img
                      src={`https://minotar.net/helm/${encodeURIComponent(player.username)}/64.png`}
                      alt={player.username}
                      width={64}
                      height={64}
                      loading="lazy"
                      className="mb-4 size-16 rounded-xl border border-white/20 shadow-lg"
                    />
                    <span className="text-lg font-black text-white group-hover:text-[#89d9d1]">
                      {player.username}
                    </span>
                    <span className="mt-1 font-mono text-sm font-bold opacity-90">
                      {player.formattedValue}
                    </span>
                  </Link>
                ))}
              </div>
            )}

            {/* Full Table */}
            <div className="overflow-hidden rounded-3xl border border-white/10 bg-black/40 backdrop-blur-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-white/3 border-b border-white/10 text-[11px] font-black uppercase tracking-widest text-gray-400">
                    <tr>
                      <th className="px-6 py-4">#</th>
                      <th className="px-6 py-4">{t('rankings.col_player', 'Jugador')}</th>
                      <th className="px-6 py-4 text-right">
                        {t('rankings.col_score', 'Puntuación')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredEntries.map((player) => (
                      <tr
                        key={player.uuid || player.username}
                        className="hover:bg-white/4 transition-colors"
                      >
                        <td className="px-6 py-4 font-mono text-xs font-black text-gray-400">
                          #{player.rank}
                        </td>
                        <td className="px-6 py-4">
                          <Link
                            to={`/u/${encodeURIComponent(player.username)}`}
                            className="flex items-center gap-3 font-bold text-white no-underline transition-colors hover:text-[#89d9d1]"
                          >
                            <img
                              src={`https://minotar.net/helm/${encodeURIComponent(player.username)}/32.png`}
                              alt={player.username}
                              width={32}
                              height={32}
                              loading="lazy"
                              className="size-8 rounded-lg border border-white/10"
                            />
                            <span>{player.username}</span>
                          </Link>
                        </td>
                        <td className="px-6 py-4 text-right font-mono font-bold text-[#89d9d1]">
                          {player.formattedValue}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </Section>
    </div>
  );
}

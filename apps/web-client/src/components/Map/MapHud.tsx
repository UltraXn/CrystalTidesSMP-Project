import { Compass, Eye, Radio, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { MapDimension } from '../../services/map/MapEngine';

export interface MapPlayerItem {
  uuid: string;
  x: number;
  y: number;
  z: number;
  stateFlags: number;
}

interface MapHudProps {
  live: boolean;
  dimension: MapDimension;
  onDimensionChange: (dim: MapDimension) => void;
  players: MapPlayerItem[];
  followingUuid: string | null;
  onFollowPlayer: (uuid: string | null) => void;
  vramUsedMb: number;
  vramBudgetMb: number;
  serverPlayers?: { online: number; max: number };
}

export default function MapHud({
  live,
  dimension,
  onDimensionChange,
  players,
  followingUuid,
  onFollowPlayer,
  vramUsedMb,
  vramBudgetMb,
  serverPlayers,
}: MapHudProps) {
  const { t } = useTranslation();

  const dimensions: Array<{ id: MapDimension; label: string }> = [
    { id: 0, label: t('map.dimension_overworld', 'Overworld') },
    { id: 1, label: t('map.dimension_nether', 'Nether') },
    { id: 2, label: t('map.dimension_end', 'The End') },
  ];

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2 backdrop-blur-md">
          <Radio
            className={`size-4 ${live ? 'text-emerald-400' : 'text-amber-400'}`}
            aria-hidden="true"
          />
          <span className="text-xs font-semibold text-white">
            {live
              ? t('map.status_live', 'En Vivo')
              : t('map.status_archive', 'Offline / Modo Archivo')}
          </span>
          {serverPlayers && (
            <span className="ml-2 border-l border-white/15 pl-2 text-xs text-slate-300">
              {t('map.server_tps', {
                defaultValue: 'Jugadores: {{online}}/{{max}}',
                online: serverPlayers.online,
                max: serverPlayers.max,
              })}
            </span>
          )}
        </div>

        <div
          className="pointer-events-auto flex items-center gap-1 rounded-xl border border-white/10 bg-slate-950/80 p-1 backdrop-blur-md"
          role="group"
          aria-label={t('map.dimension_label', 'Dimensión')}
        >
          {dimensions.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onDimensionChange(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                dimension === item.id
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="pointer-events-auto w-64 max-w-full rounded-xl border border-white/10 bg-slate-950/80 p-3 backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Users className="size-3.5 text-sky-400" aria-hidden="true" />
              {t('map.players_title', 'Jugadores en línea')} ({players.length})
            </span>
            {followingUuid && (
              <button
                type="button"
                onClick={() => onFollowPlayer(null)}
                className="flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[11px] font-medium text-sky-300 hover:bg-white/20"
              >
                <Compass className="size-3" aria-hidden="true" />
                {t('map.freecam', 'Cámara libre')}
              </button>
            )}
          </div>

          {players.length === 0 ? (
            <p className="text-xs text-slate-400">
              {t('map.no_players', 'No hay jugadores visibles en esta dimensión.')}
            </p>
          ) : (
            <ul className="max-h-36 space-y-1 overflow-y-auto">
              {players.map((p) => {
                const isFollowing = followingUuid === p.uuid;
                return (
                  <li
                    key={p.uuid}
                    className="flex items-center justify-between rounded-lg bg-white/5 px-2 py-1 text-xs text-slate-200"
                  >
                    <span className="truncate font-mono text-[11px]">{p.uuid.slice(0, 8)}</span>
                    <button
                      type="button"
                      onClick={() => onFollowPlayer(isFollowing ? null : p.uuid)}
                      className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                        isFollowing
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-white/10 text-slate-200 hover:bg-white/20'
                      }`}
                    >
                      <Eye className="size-3" aria-hidden="true" />
                      {t('map.follow_player', 'Seguir')}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="pointer-events-auto flex flex-col items-end gap-1 rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2 text-[11px] text-slate-300 backdrop-blur-md">
          <span>
            {t('map.controls_hint', 'WASD para mover · Arrastrar para rotar · Rueda para zoom')}
          </span>
          <span className="font-mono text-[10px] text-slate-400">
            {t('map.vram_usage', {
              defaultValue: 'VRAM: {{used}} / {{budget}} MB',
              used: vramUsedMb,
              budget: vramBudgetMb,
            })}
          </span>
        </div>
      </div>
    </div>
  );
}

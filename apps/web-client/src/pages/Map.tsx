import { useEffect, useRef, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSEO } from '../hooks/useSEO';
import MapHud, { type MapPlayerItem } from '../components/Map/MapHud';
import { MapEngine, type MapDimension } from '../services/map/MapEngine';
import { API_URL } from '../utils/apiConfig';

function supportsWebGL2(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGL2RenderingContext && canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

export default function MapPage() {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MapEngine | null>(null);

  const [webglReady, setWebglReady] = useState(true);
  const [live, setLive] = useState(false);
  const [dimension, setDimension] = useState<MapDimension>(0);
  const [players, setPlayers] = useState<MapPlayerItem[]>([]);
  const [followingUuid, setFollowingUuid] = useState<string | null>(null);
  const [vram, setVram] = useState({ usedMb: 0, budgetMb: 384 });
  const [serverPlayers, setServerPlayers] = useState<{ online: number; max: number } | undefined>();

  useSEO({
    title: `${t('map.title', 'Mapa en Tiempo Real')} | CrystalTides SMP`,
    description: t(
      'map.description',
      'Explora cada rincón del servidor en tiempo real desde nuestro mapa interactivo.',
    ),
    canonical: 'https://crystaltidessmp.net/map',
    noindex: false,
  });

  useEffect(() => {
    if (!supportsWebGL2()) {
      setWebglReady(false);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const engine = new MapEngine(container, {
      onLiveChange: setLive,
      onPlayersChange: setPlayers,
      onVramChange: (usedBytes, budgetBytes) => {
        setVram({
          usedMb: Math.round(usedBytes / (1024 * 1024)),
          budgetMb: Math.round(budgetBytes / (1024 * 1024)),
        });
      },
      onContextLost: () => setWebglReady(false),
    });
    engineRef.current = engine;
    void engine.bootstrap(API_URL);

    let active = true;
    const fetchStatus = async () => {
      try {
        const res = await fetch(`${API_URL}/server/status/live`);
        if (res.ok && active) {
          const data = (await res.json()) as {
            online: boolean;
            players?: { online: number; max: number };
          };
          setServerPlayers(data.online ? data.players : undefined);
        }
      } catch {
        // Non-fatal status poll error
      }
    };
    void fetchStatus();
    const timer = setInterval(() => void fetchStatus(), 30_000);

    return () => {
      active = false;
      clearInterval(timer);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleDimensionChange = (nextDim: MapDimension) => {
    setDimension(nextDim);
    setFollowingUuid(null);
    engineRef.current?.followPlayer(null);
    engineRef.current?.setDimension(nextDim);
  };

  const handleFollowPlayer = (uuid: string | null) => {
    setFollowingUuid(uuid);
    engineRef.current?.followPlayer(uuid);
  };

  return (
    <div className="relative mt-20 h-[calc(100dvh-5rem)] w-full overflow-hidden bg-slate-950">
      {!webglReady ? (
        <div className="flex h-full items-center justify-center p-6">
          <div className="flex items-center gap-3 rounded-xl border border-amber-400/50 bg-slate-900/90 px-5 py-4 text-sm font-medium text-amber-200">
            <TriangleAlert className="size-5 shrink-0 text-amber-400" aria-hidden="true" />
            <span>
              {t(
                'map.webgl_unsupported',
                'Tu navegador no soporta WebGL2 para renderizar el mapa 3D.',
              )}
            </span>
          </div>
        </div>
      ) : (
        <>
          <div ref={containerRef} className="h-full w-full" />
          <MapHud
            live={live}
            dimension={dimension}
            onDimensionChange={handleDimensionChange}
            players={players}
            followingUuid={followingUuid}
            onFollowPlayer={handleFollowPlayer}
            vramUsedMb={vram.usedMb}
            vramBudgetMb={vram.budgetMb}
            serverPlayers={serverPlayers}
          />
        </>
      )}
    </div>
  );
}

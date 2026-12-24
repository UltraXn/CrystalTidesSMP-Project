import { ArrowLeft, Map as MapIcon, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import PageHeader from '../components/Layout/PageHeader';
import { ASIDE_GRID, NOTICE, PAGE_WIDTH, TEXT_LINK } from '../components/Layout/pageStyles';
import { useSEO } from '../hooks/useSEO';

export default function MapPage() {
  const { t } = useTranslation();
  // Cuando tengas la URL real de tu Dynmap/BlueMap, ponla aquí
  const MAP_URL = ''; // Ej: "http://mc.crystaltides.net:8123"

  useSEO({
    title: `${t('map.title', 'Mapa en Tiempo Real')} | CrystalTides SMP`,
    description: t(
      'map.description',
      'Explora el mundo de CrystalTides desde tu navegador. Observa construcciones, jugadores y territorios en vivo.',
    ),
    canonical: 'https://crystaltidessmp.net/map',
    noindex: !MAP_URL,
  });

  if (MAP_URL) {
    return (
      <iframe
        src={MAP_URL}
        title={t('map.iframe_title', 'Mapa interactivo en vivo de CrystalTides SMP')}
        sandbox="allow-scripts"
        className="mt-20 block h-[calc(100dvh-5rem)] w-full border-0"
        allowFullScreen
      />
    );
  }

  return (
    <div>
      <PageHeader
        title={t('map.title', 'Mapa en Tiempo Real')}
        accent={t('map.title_accent')}
        subtitle={t(
          'map.description',
          'Explora el mundo de CrystalTides desde tu navegador. Observa construcciones, jugadores y territorios en vivo.',
        )}
      />
      <div className={`${PAGE_WIDTH} ${ASIDE_GRID} py-14 md:py-20`}>
        <MapIcon className="text-(--accent) size-14" strokeWidth={1.5} aria-hidden="true" />
        <div>
          <p
            className={`${NOTICE} flex items-center gap-3 border-amber-400/60 text-base font-semibold text-amber-300`}
          >
            <TriangleAlert className="size-5 shrink-0" aria-hidden="true" />
            {t(
              'map.unavailable_notice',
              'Próximamente: estamos preparando el mapa interactivo.',
            )}
          </p>
          <Link to="/" className={`${TEXT_LINK} mt-6`}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t('common.back_home', 'Volver al Inicio')}
          </Link>
        </div>
      </div>
    </div>
  );
}

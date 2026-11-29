import { Compass, Map as MapIcon, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';

export default function MapPage() {
  const { t } = useTranslation();
  // Cuando tengas la URL real de tu Dynmap/BlueMap, ponla aquí
  const MAP_URL = ''; // Ej: "http://mc.crystaltides.net:8123"

  return (
    <div
      style={{
        minBlockSize: 'calc(100dvh - 80px)',
        marginBlockStart: '80px',
        position: 'relative',
        background: '#050505',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {MAP_URL ? (
        <iframe
          src={MAP_URL}
          title={t('map.iframe_title', 'Mapa interactivo en vivo de CrystalTides SMP')}
          sandbox="allow-scripts"
          style={{
            inlineSize: '100%',
            blockSize: 'calc(100dvh - 80px)',
            border: 'none',
          }}
          allowFullScreen
        />
      ) : (
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background:
              'radial-gradient(circle at 50% 35%, rgb(var(--ct-crystal) / 0.14) 0%, rgba(5, 8, 14, 0.96) 65%)',
            color: '#ffffff',
            paddingBlock: 'clamp(2rem, 6vw, 4rem)',
            paddingInline: 'clamp(1rem, 4vw, 2rem)',
            textAlign: 'center',
          }}
        >
          <MapIcon
            size={72}
            aria-hidden="true"
            style={{ color: 'var(--accent)', marginBlockEnd: '1.5rem' }}
          />
          <h1
            style={{
              fontSize: 'clamp(1.75rem, 1.25rem + 2.5vw, 3rem)',
              fontWeight: 800,
              lineHeight: 1.15,
              textWrap: 'balance',
              marginBlockEnd: '1rem',
              textShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
            }}
          >
            {t('map.title', 'Mapa en Tiempo Real')}
          </h1>
          <p
            style={{
              maxInlineSize: '60ch',
              fontSize: 'clamp(1rem, 0.9rem + 0.5vw, 1.2rem)',
              lineHeight: 1.6,
              color: '#cbd5e1',
              textWrap: 'pretty',
              marginBlockEnd: '2rem',
            }}
          >
            {t(
              'map.description',
              'Explora el mundo de CrystalTides desde tu navegador. Observa construcciones, jugadores y territorios en vivo.',
            )}
          </p>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.75rem',
              paddingBlock: '0.9rem',
              paddingInline: '1.5rem',
              background: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(245, 158, 11, 0.4)',
              borderRadius: '12px',
              color: '#fde68a',
              fontWeight: 600,
              marginBlockEnd: '1.75rem',
            }}
          >
            <Compass size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>
              {t(
                'map.unavailable_notice',
                'El enlace al visor cartográfico aún no está configurado en este entorno.',
              )}
            </span>
          </div>

          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 py-3 text-sm font-bold text-white transition-colors hover:border-(--accent) hover:text-(--accent) focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>{t('common.back_home', 'Volver al Inicio')}</span>
          </Link>
        </div>
      )}
    </div>
  );
}

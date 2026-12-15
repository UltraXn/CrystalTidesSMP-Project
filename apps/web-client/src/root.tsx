import { Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion';
// 1. styles and animations
import './styles/main.css';
import './i18n';
import { AuthProvider } from './context/AuthContext';
import { SidebarProvider } from './context/SidebarContext';
import LazyWrapper from './components/Utils/LazyWrapper';
import NotFound from './pages/NotFound';
// Solo se inyecta en el HTML de respaldo de la SPA y desaparece al hidratar,
// igual que el <style> que antes vivía dentro de #root en index.html.
import initialLoaderCss from './styles/initial-loader.css?raw';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
    },
  },
});

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'VideoGame',
      '@id': 'https://crystaltidessmp.net/#game',
      name: 'CrystalTides SMP',
      description:
        'Servidor de Minecraft Java Edition (1.21+) con supervivencia modded, comunidad activa, economía, eventos y mecánicas exclusivas.',
      url: 'https://crystaltidessmp.net',
      genre: ['Survival', 'SMP', 'Multiplayer', 'RPG'],
      gamePlatform: ['PC', 'Java Edition'],
      inLanguage: ['es', 'en'],
      author: {
        '@type': 'Organization',
        name: 'CrystalTides SMP Team',
        url: 'https://crystaltidessmp.net',
      },
    },
    {
      '@type': 'FAQPage',
      '@id': 'https://crystaltidessmp.net/#faq',
      mainEntity: [
        {
          '@type': 'Question',
          name: '¿Cuál es la IP del servidor CrystalTides SMP?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'La IP oficial para unirse a CrystalTides SMP en Minecraft Java Edition (1.21.x) es mc.crystaltidessmp.net.',
          },
        },
        {
          '@type': 'Question',
          name: '¿Qué versión de Minecraft es necesaria para jugar en CrystalTides SMP?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'CrystalTides SMP es compatible con Minecraft Java Edition versiones 1.21 y superiores.',
          },
        },
        {
          '@type': 'Question',
          name: '¿Qué características tiene el servidor CrystalTides SMP?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'El servidor incluye supervivencia RPG modded con jefes 3D, economía propia con KilluCoins, sistema Gacha cosmético, mapa dinámico 2D/3D (Dynmap), foro de la comunidad y soporte técnico.',
          },
        },
      ],
    },
  ],
};

// Speculation Rules API for instant prefetching on supported Chromium browsers
const speculationRules = {
  prefetch: [
    {
      source: 'list',
      urls: ['/wiki', '/forum', '/gacha', '/rules', '/status', '/donors', '/blog'],
    },
  ],
};

export function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <head>
        <meta charSet="UTF-8" />
        <link rel="icon" type="image/webp" href="/images/ui/logo.webp" />
        <link
          rel="preload"
          as="image"
          href="/images/backgrounds/hero-bg-1.webp"
          fetchPriority="high"
        />
        <link rel="preconnect" href="https://mc-heads.net" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta
          name="description"
          content="CrystalTides SMP: Servidor de Minecraft Java Edition (1.21+) con supervivencia RPG, economía KilluCoins, jefes 3D, eventos en vivo y comunidad activa. ¡Únete ya!"
        />
        <meta
          name="keywords"
          content="Minecraft, SMP, Servidor Minecraft, Servidor Español, Survival, Java Edition, Bedrock, CrystalTides, Minecraft SMP, Comunidad Minecraft"
        />
        <link rel="canonical" href="https://crystaltidessmp.net/" />
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LLMs.txt" />

        {/* Universal Open Graph (Discord, Reddit, WhatsApp, Facebook, LinkedIn, Telegram) */}
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://crystaltidessmp.net/" />
        <meta property="og:site_name" content="CrystalTides SMP" />
        <meta
          property="og:title"
          content="CrystalTides SMP - Servidor de Minecraft Survival 1.21+"
        />
        <meta
          property="og:description"
          content="Servidor de Minecraft Java Edition (1.21+) con comunidad activa, economía, jefes RPG 3D, eventos en vivo y lanzador oficial en 1-Click."
        />
        <meta property="og:image" content="https://crystaltidessmp.net/images/ui/logo.webp" />
        <meta
          property="og:image:secure_url"
          content="https://crystaltidessmp.net/images/ui/logo.webp"
        />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="CrystalTides SMP Minecraft Server" />

        {/* Twitter / X Cards */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@CrystalTidesSMP" />
        <meta name="twitter:creator" content="@CrystalTidesSMP" />
        <meta
          name="twitter:title"
          content="CrystalTides SMP - Servidor de Minecraft Survival 1.21+"
        />
        <meta
          name="twitter:description"
          content="Servidor de Minecraft Java Edition (1.21+) con comunidad activa, economía, jefes RPG 3D y eventos en vivo."
        />
        <meta name="twitter:image" content="https://crystaltidessmp.net/images/ui/logo.webp" />

        {/* Theme Color for Discord Embed Accent & Mobile Browsers */}
        <meta name="theme-color" content="#0F969C" />
        <title>CrystalTides SMP — Servidor de Minecraft Survival 1.21+ Java Edition</title>

        {/* Schema.org JSON-LD Structured Data Graph for Google & AI LLMs (GEO/AIO) */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <script
          type="speculationrules"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(speculationRules) }}
        />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LazyMotion features={domAnimation}>
        {/* reducedMotion="never": force smooth animations across all browsers including Opera GX */}
        <MotionConfig reducedMotion="user">
          <AuthProvider>
            <SidebarProvider>
              <Outlet />
            </SidebarProvider>
          </AuthProvider>
        </MotionConfig>
      </LazyMotion>
    </QueryClientProvider>
  );
}

export function ErrorBoundary() {
  return (
    <LazyWrapper>
      <NotFound />
    </LazyWrapper>
  );
}

// Se pre-genera en dist/client/__spa-fallback.html: lo ven las rutas que no se pre-generan
// mientras carga el JavaScript, y los rastreadores que no ejecutan JavaScript.
export function HydrateFallback() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: initialLoaderCss }} />
      <div className="loader-fullscreen-initial">
        <div className="loader-visual-wrapper">
          <div className="prism-container">
            <div className="prism-glass">
              <div className="loader-logo-wrapper">
                <img src="/images/ui/logo.webp" alt="Crystal Tides" width="70" height="70" />
              </div>
            </div>
          </div>
          <div className="prism-rays">
            <div className="ray ray-1"></div>
            <div className="ray ray-2"></div>
            <div className="ray ray-3"></div>
            <div className="ray ray-4"></div>
            <div className="ray ray-5"></div>
          </div>
          <div className="particles">
            <div className="particle p1"></div>
            <div className="particle p2"></div>
            <div className="particle p3"></div>
            <div className="particle p4"></div>
          </div>
        </div>
        <div className="loader-text-wrapper">
          <div className="loader-text-premium">CARGANDO CONTENIDO...</div>
          <div className="loader-subtitle">POR FAVOR ESPERA...</div>
        </div>
      </div>

      {/* Semantic SEO & AIO Fallback for Crawlers and AI Bots (GPTBot, ClaudeBot, Googlebot) */}
      <header className="seo-sr-fallback">
        <h1>CrystalTides SMP — Servidor de Minecraft Survival 1.21+ Java Edition</h1>
        <p>
          Bienvenido a CrystalTides SMP, el servidor de Minecraft Java Edition (versiones 1.21+)
          con la mejor comunidad hispanohablante. Disfruta de una experiencia de supervivencia RPG
          mejorada, jefes 3D exclusivos, economía propia impulsada por KilluCoins, sistema
          cosmético Gacha, eventos dinámicos en vivo, mapa web dinámico y lanzador oficial en
          1-Click.
        </p>
        <section>
          <h2>Conectarse al Servidor</h2>
          <p>
            Dirección IP de conexión: <strong>mc.crystaltidessmp.net</strong>
          </p>
          <p>Versión admitida: Minecraft Java Edition 1.21.x</p>
        </section>
        <nav aria-label="Navegación de recursos">
          <ul>
            <li>
              <a href="/wiki">Wiki oficial y guías de supervivencia</a>
            </li>
            <li>
              <a href="/rules">Reglas y normativas del servidor</a>
            </li>
            <li>
              <a href="/forum">Foro y discusiones de la comunidad</a>
            </li>
            <li>
              <a href="/status">Estado del servidor en tiempo real</a>
            </li>
            <li>
              <a href="/blog">Noticias y notas de versión</a>
            </li>
          </ul>
        </nav>
      </header>

      <noscript>
        <div
          style={{
            backgroundColor: '#0b0c10',
            color: '#89d9d1',
            padding: '2rem',
            textAlign: 'center',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <h2>CrystalTides SMP — Servidor de Minecraft Java Edition 1.21+</h2>
          <p>
            Para explorar todas las animaciones y funcionalidades interactivas de nuestra
            plataforma web, activa JavaScript.
          </p>
          <p>
            <strong>IP Oficial de Minecraft:</strong> <code>mc.crystaltidessmp.net</code> (1.21.x)
          </p>
        </div>
      </noscript>
    </>
  );
}

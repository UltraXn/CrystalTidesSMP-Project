import { useMotionPreference } from '../../hooks/useMotionPreference';
import { useCopyText } from '../../hooks/useCopyText';
import { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Copy, Check, Coffee, Gamepad2, MessageSquare } from 'lucide-react';
import HeroBackgroundCarousel from './Carousel';
import HeroParticles from './Particles';
import { gsap } from 'gsap';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { SERVER_ADDRESS } from '../../config/server';
import { apiRequest } from '../../services/apiClient';
import { API_URL } from '../../utils/apiConfig';

const HowToPlayModal = lazy(() => import('./HowToPlayModal'));

interface Slide {
  image: string;
  title?: string;
  text?: string;
  buttonText?: string;
  link?: string;
}

interface HeroProps {
  mockSlides?: Slide[];
  mockPlayerCount?: number;
  mockIsOnline?: boolean;
}

const renderBrandText = () => {
  const words = 'CRYSTALTIDES SMP'.split(' ');
  return words.map((word, wordIdx) => (
    <span key={word}>
      {wordIdx > 0 && ' '}
      <span className="inline-block whitespace-nowrap">
        {word.split('').map((char, charIdx) => (
          <span key={`char-${wordIdx}-${charIdx}-${char}`} className="hero-brand-char inline-block">
            {char}
          </span>
        ))}
      </span>
    </span>
  ));
};

async function loadHeroSettings(apiUrl: string) {
  const res = await fetch(`${apiUrl}/settings`);
  if (!res.ok) throw new Error('HTTP error ' + res.status);
  return res.json();
}

const serverStatusSchema = z.object({
  online: z.boolean(),
  players: z.object({ online: z.number() }),
});

export default function Hero({ mockSlides, mockPlayerCount, mockIsOnline }: HeroProps = {}) {
  const { t } = useTranslation();
  const { copy, copied, failed } = useCopyText();
  const reduced = useMotionPreference();
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const ip = SERVER_ADDRESS;

  const welcomeRef = useRef<HTMLDivElement>(null);
  const descRef = useRef<HTMLParagraphElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const actionGroupRef = useRef<HTMLDivElement>(null);

  const { data: slides = mockSlides || [] } = useQuery<Slide[]>({
    queryKey: ['heroSlides'],
    queryFn: async () => {
      if (mockSlides) return mockSlides;
      const data = await loadHeroSettings(API_URL);
      if (data.hero_slides) {
        try {
          const parsed =
            typeof data.hero_slides === 'string' ? JSON.parse(data.hero_slides) : data.hero_slides;
          return (parsed || []) as Slide[];
        } catch (e) {
          console.error('Error parsing hero slides', e);
        }
      }
      return [];
    },
    enabled: !mockSlides,
    staleTime: 60_000,
  });

  const { data: serverStatus } = useQuery({
    queryKey: ['serverStatus', API_URL],
    queryFn: ({ signal }) =>
      apiRequest('/server/status/live', serverStatusSchema, { auth: 'public', signal }),
    enabled: mockIsOnline === undefined || mockPlayerCount === undefined,
    staleTime: 30_000,
  });

  const isOnline = mockIsOnline ?? serverStatus?.online;
  const playerCount = mockPlayerCount ?? serverStatus?.players.online ?? 0;

  useEffect(() => {
    if (reduced) return;
    const ctx = gsap.context(() => {
      // Set initial hidden states to prevent FOUC / stiff jumps
      gsap.set(welcomeRef.current, { y: -15, opacity: 0 });
      gsap.set('.hero-brand-char', { y: 30, opacity: 0 });
      gsap.set([descRef.current, containerRef.current], { y: 25, opacity: 0 });

      const tl = gsap.timeline({
        defaults: { ease: 'power3.out', duration: 0.9 },
      });

      // Buttery smooth entrance sequence
      tl.to(welcomeRef.current, { y: 0, opacity: 1, duration: 0.7 })
        .to(
          '.hero-brand-char',
          {
            y: 0,
            opacity: 1,
            stagger: 0.025,
            duration: 0.7,
            ease: 'back.out(1.5)',
          },
          '-=0.4',
        )
        .to(
          [descRef.current, containerRef.current],
          { y: 0, opacity: 1, stagger: 0.15, duration: 0.7 },
          '-=0.4',
        );
    });

    return () => {
      ctx.revert();
    };
  }, [reduced]);

  return (
    <div
      style={{
        position: 'relative',
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        paddingTop: '80px', // Header offset
        paddingBottom: '40px',
      }}
    >
      {/* Background Carousel & Particles */}
      <HeroBackgroundCarousel slides={slides} />
      {!reduced && <HeroParticles />}

      {/* Gradient Overlays */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at center, transparent 0%, rgba(10, 10, 15, 0.8) 100%)',
          pointerEvents: 'none',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: '200px',
          background: 'linear-gradient(to top, var(--bg-primary, var(--bg)), transparent)',
          pointerEvents: 'none',
        }}
      />

      {/* Content Container */}
      <div
        className="px-4 sm:px-8"
        style={{
          position: 'relative',
          zIndex: 10,
          maxWidth: '1200px',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
        }}
      >
        {/* Top Welcome Badge */}
        <div
          ref={welcomeRef}
          className="text-(--accent) mb-2 text-xs font-black uppercase tracking-[0.25em] opacity-95 drop-shadow-md md:text-sm"
        >
          {t('hero.welcome', 'BIENVENIDO A')}
        </div>

        {/* Main Title */}
        <h1
          style={{
            fontSize: 'clamp(1.85rem, 5.8vw, 4.6rem)',
            fontWeight: 900,
            lineHeight: 1.08,
            letterSpacing: '-0.02em',
            marginBottom: '1.25rem',
            textShadow:
              '0 0 25px rgba(255, 255, 255, 0.4), 0 0 50px rgba(137, 217, 209, 0.25), 0 15px 40px rgba(0, 0, 0, 0.8)',
            textWrap: 'balance',
            maxWidth: '100%',
          }}
        >
          {renderBrandText()}
        </h1>

        {/* Subtitle / Description */}
        <p
          ref={descRef}
          className="mb-6 max-w-xl text-sm/relaxed font-medium italic text-gray-200 md:text-base"
        >
          {t(
            'hero.subtitle',
            'Sumérgete en un mundo de aventuras, comunidad y creatividad sin límites. ¡Únete a nosotros! Te esperamos✨',
          )}
        </p>

        {/* Online Status Pill & Launcher Link */}
        <div className="mb-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/status"
            className="group inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border border-white/25 bg-black/75 px-4 py-2 text-xs font-bold text-gray-100 no-underline shadow-[0_0_20px_rgba(0,0,0,0.6)] backdrop-blur-md transition-[border-color,color,background-color,transform] duration-200 hover:scale-[1.03] hover:border-[#89d9d1]/75 active:scale-[0.96] md:min-h-10"
          >
            <span
              aria-hidden="true"
              className="size-2.5 rounded-full transition-transform duration-300 group-hover:scale-110"
              style={{
                backgroundColor: isOnline ? '#4ade80' : '#ef4444',
                boxShadow: isOnline ? '0 0 12px #4ade80' : '0 0 12px #ef4444',
              }}
            />
            <span className="tabular-nums transition-colors group-hover:text-white">
              {isOnline
                ? `${playerCount} ${t('hero.players_online', 'Jugadores Online')}`
                : t('hero.status.offline', 'OFFLINE')}
            </span>
          </Link>

          <Link
            to="/launcher"
            className="group inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-[#89d9d1]/50 bg-slate-950/85 px-4 py-2 text-xs font-bold text-gray-100 no-underline shadow-[0_0_20px_rgba(137,217,209,0.25)] backdrop-blur-md transition-[border-color,background-color,transform] duration-200 hover:scale-[1.03] hover:border-[#89d9d1] active:scale-[0.96] md:min-h-10"
          >
            <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-[#89d9d1]" />
            <span className="text-xs font-black uppercase tracking-wider text-[#89d9d1]">
              {t('hero.official_launcher', 'Launcher Oficial')}
            </span>
            <span className="hidden font-normal text-gray-300 sm:inline">• Rust 0.6s</span>
            <span
              aria-hidden="true"
              className="text-[#89d9d1] transition-transform group-hover:translate-x-0.5"
            >
              &rarr;
            </span>
          </Link>
        </div>

        {/* Action Group */}
        <div ref={containerRef} className="flex w-full max-w-md flex-col items-center gap-6">
          {/* Copy IP Box */}
          <div className="flex w-full flex-col items-stretch justify-between gap-3 rounded-2xl border border-[#89d9d1]/45 bg-black/80 p-3.5 shadow-[0_0_30px_rgba(0,0,0,0.7),0_0_15px_rgba(137,217,209,0.15)] backdrop-blur-xl sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-col items-start pl-1 text-left sm:pl-3">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#89d9d1]">
                {t('hero.edition', 'EDICIÓN .JAVA')}
              </span>
              <span className="break-all font-mono text-sm font-black tracking-wide text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.8)] sm:break-normal sm:text-base md:text-lg">
                {ip}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void copy(ip)}
              aria-label={copied ? t('hero.copied', '¡COPIADO!') : t('hero.copy_ip', 'COPIAR IP')}
              className="flex min-h-11 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#89d9d1]/50 bg-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-[0_0_15px_rgba(137,217,209,0.2)] transition-[background-color,border-color,color,transform] duration-200 hover:border-[#89d9d1] hover:bg-[#89d9d1]/20 active:scale-[0.96] sm:w-auto md:min-h-10"
            >
              {copied ? (
                <Check size={14} className="text-green-400" aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              {copied ? t('hero.copied', '¡COPIADO!') : t('hero.copy_ip', 'COPIAR IP')}
            </button>
            {failed && (
              <span role="alert" className="text-sm text-rose-200">
                {t('hero.copy_failed')}
              </span>
            )}
            <output className="sr-only" aria-live="polite">
              {copied ? t('hero.copied') : ''}
            </output>
          </div>

          {/* Action Buttons */}
          <div ref={actionGroupRef} className="flex w-full flex-col items-center gap-3">
            <div className="flex w-full items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowHowToPlay(true)}
                className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#89d9d1] px-5 py-3 text-xs font-black uppercase tracking-widest text-black shadow-[0_0_25px_rgba(137,217,209,0.45)] transition-[background-color,transform] duration-200 hover:scale-[1.03] hover:bg-[#72cac2] active:scale-[0.96]"
              >
                <Gamepad2 size={16} aria-hidden="true" />
                {t('hero.how_to_play', 'CÓMO JUGAR')}
              </button>
              <a
                href="https://discord.com/invite/TDmwYNnvyT"
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#5865F2] px-5 py-3 text-xs font-black uppercase tracking-widest text-white no-underline shadow-[0_0_20px_rgba(88,101,242,0.4)] transition-[background-color,transform] duration-200 hover:scale-[1.03] hover:bg-[#4752c4] active:scale-[0.96]"
              >
                <MessageSquare size={16} aria-hidden="true" />
                {t('hero.discord_cta', 'DISCORD')}
              </a>
            </div>
            <div className="flex w-full items-center justify-center gap-3">
              <a
                href="https://ko-fi.com/ultraxn"
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-[#89d9d1]/60 bg-black/70 px-4 py-2.5 text-[11px] font-black uppercase tracking-widest text-[#89d9d1] no-underline transition-[border-color,background-color] duration-200 hover:border-[#89d9d1] hover:bg-[#89d9d1]/15"
              >
                <Coffee size={14} aria-hidden="true" />
                {t('nav.kofi', 'KO-FI')}
              </a>
              <Link
                to="/donors"
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-white/25 bg-black/70 px-4 py-2.5 text-[11px] font-black uppercase tracking-widest text-gray-100 no-underline transition-[border-color,color] duration-200 hover:border-[#89d9d1]/60 hover:text-white"
              >
                {t('nav.donators', 'DONADORES')}
              </Link>
            </div>
          </div>
        </div>
      </div>
      {showHowToPlay && (
        <Suspense fallback={null}>
          <HowToPlayModal isOpen onClose={() => setShowHowToPlay(false)} serverIp={ip} />
        </Suspense>
      )}
    </div>
  );
}

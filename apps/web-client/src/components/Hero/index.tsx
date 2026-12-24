import { useMotionPreference } from '../../hooks/useMotionPreference';
import { useCopyText } from '../../hooks/useCopyText';
import { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { ArrowRight, Copy, Check } from 'lucide-react';
import { z } from 'zod';
import HeroBackgroundCarousel from './Carousel';
import HeroParticles from './Particles';
import { gsap } from 'gsap';
import { useTranslation } from 'react-i18next';
import { SERVER_ADDRESS } from '../../config/server';
import { API_URL } from '../../utils/apiConfig';
import { apiRequest } from '../../services/apiClient';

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

const liveStatusSchema = z.object({
  online: z.boolean(),
  players: z.object({ online: z.number() }),
});

const PILL_CLASS =
  'border-(--border-low) hover:border-(--accent) bg-(--bg)/90 inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-[13px] no-underline transition-colors duration-200 md:min-h-9';
const CTA_CLASS =
  'flex min-h-13 flex-1 items-center justify-center gap-2.5 rounded-xl border px-4 text-[15px] font-bold uppercase no-underline transition-[background-color,filter,transform] duration-200 active:scale-[0.97]';
const TEXT_LINK_CLASS =
  'hover:text-(--accent) inline-flex min-h-11 items-center text-gray-200 underline decoration-white/30 underline-offset-4 transition-colors duration-200';

async function loadHeroSettings(apiUrl: string) {
  const res = await fetch(`${apiUrl}/settings`);
  if (!res.ok) throw new Error('HTTP error ' + res.status);
  return res.json();
}

export default function Hero({ mockSlides, mockPlayerCount, mockIsOnline }: HeroProps = {}) {
  const { t } = useTranslation();
  const { copy, copied, failed } = useCopyText();
  const reduced = useMotionPreference();
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const ip = SERVER_ADDRESS;

  const welcomeRef = useRef<HTMLDivElement>(null);
  const descRef = useRef<HTMLParagraphElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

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
    queryKey: ['heroServerStatus'],
    queryFn: ({ signal }) =>
      apiRequest('/server/status/live', liveStatusSchema, { auth: 'public', signal }),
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
      gsap.set('.hero-brand-word', { y: 30, opacity: 0 });
      gsap.set([descRef.current, containerRef.current], { y: 25, opacity: 0 });

      const tl = gsap.timeline({
        defaults: { ease: 'power3.out', duration: 0.9 },
      });

      // Buttery smooth entrance sequence
      tl.to(welcomeRef.current, { y: 0, opacity: 1, duration: 0.7 })
        .to(
          '.hero-brand-word',
          {
            y: 0,
            opacity: 1,
            stagger: 0.12,
            duration: 0.7,
            ease: 'power3.out',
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
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden pb-28 pt-24 lg:pb-10">
      {/* Background Carousel & Particles */}
      <HeroBackgroundCarousel slides={slides} />
      {!reduced && <HeroParticles />}

      <div className="relative z-10 flex w-full flex-col items-center px-4 text-center">
        <div
          ref={welcomeRef}
          className="text-(--accent) mb-3 text-xs font-bold uppercase tracking-[0.2em] md:text-[15px]"
        >
          {t('hero.welcome', 'BIENVENIDO A')}
        </div>

        <h1 className="mb-6 text-[clamp(2.4rem,13.3vw,4.5rem)]/[0.98] font-extrabold tracking-[-0.03em] text-white sm:text-[clamp(3.5rem,9.7vw,8.75rem)]/[1]">
          <span className="hero-brand-word inline-block">CrystalTides</span>{' '}
          <em className="hero-brand-word text-(--accent) inline-block">SMP</em>
        </h1>

        <p
          ref={descRef}
          className="max-w-160 mb-7 text-base/relaxed text-gray-100 md:text-[21px]/8"
        >
          {t(
            'hero.subtitle',
            'Sumérgete en un mundo de aventuras, comunidad y creatividad sin límites. ¡Únete a nosotros! Te esperamos✨',
          )}
        </p>

        {/* Online Status Pill & Launcher Link */}
        <div className="mb-8 flex flex-wrap items-center justify-center gap-3">
          <Link to="/status" className={`${PILL_CLASS} font-bold text-white`}>
            <span
              aria-hidden="true"
              className={`size-2 rounded-full ${isOnline ? 'bg-green-400' : 'bg-red-500'}`}
            />
            <span className="tabular-nums">
              {isOnline
                ? `${playerCount} ${t('hero.players_online', 'Jugadores Online')}`
                : t('hero.status.offline', 'OFFLINE')}
            </span>
          </Link>

          <Link to="/launcher" className={`${PILL_CLASS} group`}>
            <span className="text-(--accent) font-bold">
              {t('hero.official_launcher', 'Launcher Oficial')}
            </span>
            <span className="hidden font-medium text-gray-300 sm:inline">• Rust 0.6s</span>
            <ArrowRight
              size={14}
              aria-hidden="true"
              className="text-(--accent) transition-transform group-hover:translate-x-0.5"
            />
          </Link>
        </div>

        <div ref={containerRef} className="max-w-115 flex w-full flex-col items-center gap-6">
          {/* Copy IP Box */}
          <div className="border-(--border-low) bg-(--bg)/90 sm:py-4.5 flex w-full flex-col items-stretch justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:px-6">
            <div className="flex min-w-0 flex-col items-start text-left">
              <span className="text-(--accent) text-xs font-bold uppercase tracking-wider">
                {t('hero.edition', 'EDICIÓN .JAVA')}
              </span>
              <span className="break-all text-[17px] font-semibold text-white sm:break-normal sm:text-[19px]">
                {ip}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void copy(ip)}
              aria-label={copied ? t('hero.copied', '¡COPIADO!') : t('hero.copy_ip', 'COPIAR IP')}
              className="border-(--border-low) hover:border-(--accent) flex min-h-11 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 text-[13px] font-bold uppercase text-white transition-[background-color,border-color,transform] duration-200 hover:bg-white/5 active:scale-[0.97] sm:w-auto"
            >
              {copied ? (
                <Check size={16} className="text-green-400" aria-hidden="true" />
              ) : (
                <Copy size={16} aria-hidden="true" />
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
          <div className="flex w-full items-center justify-center gap-4">
            <a
              href="https://ko-fi.com/ultraxn"
              target="_blank"
              rel="noopener noreferrer"
              className={`${CTA_CLASS} bg-(--accent) border-(--accent) text-black hover:brightness-110`}
            >
              <img
                src="https://storage.ko-fi.com/cdn/cup-border.png"
                alt=""
                aria-hidden="true"
                className="h-4 w-auto"
              />
              {t('nav.kofi', 'KO-FI')}
            </a>
            <Link
              to="/donors"
              className={`${CTA_CLASS} border-(--accent) text-(--accent) hover:bg-(--accent)/15 bg-(--bg)/90`}
            >
              {t('nav.donators', 'DONADORES')}
            </Link>
          </div>

          <div className="flex items-center justify-center gap-6 text-sm font-semibold">
            <button
              type="button"
              onClick={() => setShowHowToPlay(true)}
              className={`${TEXT_LINK_CLASS} cursor-pointer`}
            >
              {t('hero.how_to_play', 'CÓMO JUGAR')}
            </button>
            <a
              href="https://discord.com/invite/TDmwYNnvyT"
              target="_blank"
              rel="noopener noreferrer"
              className={TEXT_LINK_CLASS}
            >
              {t('hero.discord_cta', 'DISCORD')}
            </a>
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

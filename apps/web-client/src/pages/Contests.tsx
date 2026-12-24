import { useState, useEffect, useRef, type ReactElement } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Hammer,
  Dices,
  MapPinned,
  Footprints,
  CheckCircle,
  Hourglass,
  Flag,
  LogIn,
  X,
  Trophy,
  Crown,
} from 'lucide-react';
import { gsap } from 'gsap';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useNavigate } from 'react-router';
import { m as motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { z } from 'zod';

import Section from '../components/Layout/Section';
import ConfirmationModal from '../components/UI/ConfirmationModal';
import LoadError from '../components/UI/LoadError';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/apiClient';
import { supabase } from '../services/supabaseClient';
import { useSEO } from '../hooks/useSEO';

const contestsSchema = z.array(
  z.object({
    id: z.union([z.string(), z.number()]),
    title: z.string(),
    title_en: z.string().nullish(),
    description: z.string().nullish(),
    description_en: z.string().nullish(),
    type: z.string().nullish(),
    status: z.enum(['active', 'soon', 'finished']),
    start_date: z.string().nullish(),
    end_date: z.string().nullish(),
    /** By place. A place that is missing or empty has no confirmed winner yet. */
    winners: z.array(z.string().nullable()).nullish(),
  }),
);
type ContestEvent = z.infer<typeof contestsSchema>[number];

interface ContestCardProps {
  event: ContestEvent;
  onRegister: (eventId: string | number) => void;
  registering: boolean;
  isRegistered: boolean;
  onOpenPodium: (event: ContestEvent) => void;
}

interface PodiumModalProps {
  event: ContestEvent | null;
  onClose: () => void;
}

interface ContestGridProps {
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  events: ContestEvent[];
  myRegistrations: Array<{ event_id: string }>;
  registeringId: string | number | null;
  onRegister: (id: string | number) => void;
  onOpenPodium: (event: ContestEvent) => void;
}

const CONSTANTS = {
  MC_HEADS_URL: 'https://mc-heads.net/body',
  CARD_SELECTOR: '.contest-card',
  DEFAULT_API_URL: '/api',
} as const;

const ICON_MAP: Record<string, ReactElement> = {
  hammer: <Hammer aria-hidden="true" />,
  dice: <Dices aria-hidden="true" />,
  map: <MapPinned aria-hidden="true" />,
  running: <Footprints aria-hidden="true" />,
};

const STATUS_COLORS: Record<ContestEvent['status'], string> = {
  active: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  soon: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  finished: 'bg-red-500/20 text-red-300 border-red-500/40',
};

const parseDate = (value?: string | null): Date | null => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

const getEventDates = (event: ContestEvent, t: TFunction) => {
  if (event.status === 'finished') return null;
  const isActive = event.status === 'active';
  const date = parseDate(isActive ? event.end_date : event.start_date);
  if (!date) return null;
  return {
    label: isActive
      ? t('contests.ends_in', 'Finaliza en:')
      : t('contests.starts_in', 'Comienza en:'),
    date,
  };
};

const getConfirmedWinners = ({ winners }: ContestEvent): (string | null)[] =>
  [0, 1, 2].map((place) => winners?.[place]?.trim() || null);

const calculateTimeLeft = (targetDate: Date) => {
  const difference = targetDate.getTime() - Date.now();
  if (difference <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  return {
    days: Math.floor(difference / (1000 * 60 * 60 * 24)),
    hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((difference / 1000 / 60) % 60),
    seconds: Math.floor((difference / 1000) % 60),
  };
};

const CountdownTimer = ({ targetDate }: { targetDate: Date }) => {
  const [timeLeft, setTimeLeft] = useState(() => calculateTimeLeft(targetDate));

  useEffect(() => {
    const updateTimer = () => setTimeLeft(calculateTimeLeft(targetDate));
    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  return (
    <div className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 font-mono text-sm tabular-nums text-white">
      <div className="flex flex-col items-center">
        <span className="text-sm font-black leading-none">
          {String(timeLeft.days).padStart(2, '0')}
        </span>
        <span className="mt-0.5 text-[10px] font-black uppercase text-slate-300">d</span>
      </div>
      <span className="animate-pulse font-black text-slate-400" aria-hidden="true">
        :
      </span>
      <div className="flex flex-col items-center">
        <span className="text-sm font-black leading-none">
          {String(timeLeft.hours).padStart(2, '0')}
        </span>
        <span className="mt-0.5 text-[10px] font-black uppercase text-slate-300">h</span>
      </div>
      <span className="animate-pulse font-black text-slate-400" aria-hidden="true">
        :
      </span>
      <div className="flex flex-col items-center">
        <span className="text-sm font-black leading-none">
          {String(timeLeft.minutes).padStart(2, '0')}
        </span>
        <span className="mt-0.5 text-[10px] font-black uppercase text-slate-300">m</span>
      </div>
      <span className="animate-pulse font-black text-slate-400" aria-hidden="true">
        :
      </span>
      <div className="text-(--accent) flex flex-col items-center">
        <span className="text-sm font-black leading-none">
          {String(timeLeft.seconds).padStart(2, '0')}
        </span>
        <span className="text-(--accent) mt-0.5 text-[10px] font-black uppercase">s</span>
      </div>
    </div>
  );
};

const getStatusBadge = (status: ContestEvent['status'], label: string) => {
  return (
    <div
      className={`flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-black uppercase tracking-widest ${STATUS_COLORS[status]}`}
    >
      {status === 'active' && (
        <CheckCircle size={14} aria-hidden="true" className="animate-pulse" />
      )}
      {status === 'soon' && (
        <Hourglass size={14} aria-hidden="true" className="animate-spin-slow" />
      )}
      {status === 'finished' && <Flag size={14} aria-hidden="true" />}
      <span>{label}</span>
    </div>
  );
};

const getCardActionButtonContent = (
  registering: boolean,
  isRegistered: boolean,
  t: (key: string) => string,
): ReactElement => {
  if (registering) {
    return <LogIn aria-hidden="true" className="animate-bounce" />;
  }
  if (isRegistered) {
    return (
      <>
        <CheckCircle aria-hidden="true" className="text-emerald-400" />
        <span>{t('contests.registered_btn')}</span>
      </>
    );
  }
  return (
    <>
      <LogIn aria-hidden="true" />
      <span>{t('contests.register_btn')}</span>
    </>
  );
};

const ContestCard = ({
  event,
  onRegister,
  registering,
  isRegistered,
  onOpenPodium,
}: Readonly<ContestCardProps>) => {
  const { t, i18n } = useTranslation();
  const { id, title, title_en, description, description_en, type, status } = event;

  const statusLabel = t(`contests.status.${status}`);
  const isEn = i18n.language.startsWith('en');
  const displayTitle = isEn && title_en ? title_en : title;
  const displayDescription = isEn && description_en ? description_en : description;

  const dates = getEventDates(event, t);
  const cardIcon = ICON_MAP[type ?? ''] ?? <Hammer aria-hidden="true" />;
  const isActionDisabled = registering || isRegistered;

  return (
    <article className="contest-card hover:shadow-(--accent)/20 hover:border-(--accent)/40 group relative flex min-w-0 flex-col gap-6 overflow-hidden rounded-3xl border border-white/15 bg-black/45 p-6 backdrop-blur-xl transition-colors duration-500 hover:-translate-y-2 hover:bg-white/5 hover:shadow-2xl sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-8 -right-8 rotate-12 text-[180px] text-white/5 transition-colors group-hover:scale-110 group-hover:text-white/10"
      >
        {cardIcon}
      </div>

      <div className="flex items-start justify-between">{getStatusBadge(status, statusLabel)}</div>

      <div className="relative z-10 flex flex-col gap-4">
        <div className="text-(--accent) flex size-14 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-3xl transition-transform group-hover:rotate-12 group-hover:scale-110">
          {cardIcon}
        </div>
        <h3 className="group-hover:text-(--accent) text-balance text-2xl font-black text-white transition-colors">
          {displayTitle}
        </h3>
        <p className="line-clamp-3 text-pretty text-sm/relaxed font-medium italic text-slate-300">
          "{displayDescription}"
        </p>

        {dates && (
          <div className="mt-2 flex flex-col gap-1.5">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-300">
              {dates.label}
            </span>
            <CountdownTimer targetDate={dates.date} />
          </div>
        )}
      </div>

      <div className="relative z-10 mt-auto">
        {status === 'finished' ? (
          <button
            type="button"
            onClick={() => onOpenPodium(event)}
            className="bg-linear-to-r focus-visible:outline-(--accent) flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-amber-500/35 from-amber-500/15 to-orange-500/15 py-3.5 text-sm font-black uppercase tracking-widest text-amber-200 transition-colors hover:scale-[1.02] hover:border-amber-400/60 hover:from-amber-500/25 hover:to-orange-500/25 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
          >
            <Trophy size={16} aria-hidden="true" />
            <span>{t('contests.view_podium_clean', 'Ver Podio')}</span>
          </button>
        ) : (
          <button
            type="button"
            className={`focus-visible:outline-(--accent) flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-black uppercase tracking-widest transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
              isActionDisabled
                ? 'cursor-not-allowed border border-white/15 bg-white/10 text-slate-200 opacity-75'
                : 'hover:bg-(--accent) cursor-pointer bg-white text-black shadow-xl shadow-black/50 hover:scale-105 active:scale-[0.96]'
            }`}
            onClick={() => !isRegistered && onRegister(id)}
            disabled={isActionDisabled}
          >
            {getCardActionButtonContent(registering, isRegistered, t)}
          </button>
        )}
      </div>
    </article>
  );
};

interface PodiumPlayerProps {
  winner: string | null;
  size: number;
  imageClass: string;
  nameClass: string;
}

const PodiumPlayer = ({ winner, size, imageClass, nameClass }: Readonly<PodiumPlayerProps>) => {
  const { t } = useTranslation();

  if (!winner) {
    return (
      <span className="w-full text-center text-xs font-semibold italic text-slate-300">
        {t('contests.place_pending')}
      </span>
    );
  }
  return (
    <>
      <img
        src={`${CONSTANTS.MC_HEADS_URL}/${winner}/${size}`}
        alt={winner}
        loading="lazy"
        decoding="async"
        className={`mb-2 object-contain filter ${imageClass}`}
      />
      <span className={`w-full truncate text-center text-xs font-black ${nameClass}`}>
        {winner}
      </span>
    </>
  );
};

const PodiumStep = ({ place, winner }: { place: 1 | 2 | 3; winner: string | null }) => {
  if (place === 1) {
    return (
      <motion.div
        initial={{ y: 70, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.1, type: 'spring', stiffness: 100 }}
        className="z-10 flex min-w-0 max-w-32 flex-1 flex-col items-center"
      >
        {winner && (
          <Crown size={24} aria-hidden="true" className="mb-1 animate-bounce text-amber-400" />
        )}
        <PodiumPlayer
          winner={winner}
          size={150}
          imageClass="h-24 drop-shadow-[0_8px_15px_rgba(251,191,36,0.3)] sm:h-32 md:h-36"
          nameClass="text-amber-300 sm:text-sm"
        />
        <div className="bg-linear-to-b mt-2 flex h-20 w-full items-center justify-center rounded-t-xl border border-b-0 border-amber-500/45 from-amber-500/20 to-amber-500/5 shadow-lg shadow-amber-500/5 sm:h-24">
          <span className="text-2xl font-black tabular-nums text-amber-400 sm:text-3xl">1</span>
        </div>
      </motion.div>
    );
  }

  if (place === 2) {
    return (
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2, type: 'spring', stiffness: 100 }}
        className="flex min-w-0 max-w-28 flex-1 flex-col items-center"
      >
        <PodiumPlayer
          winner={winner}
          size={120}
          imageClass="h-20 drop-shadow-[0_5px_10px_rgba(0,0,0,0.5)] sm:h-28 md:h-32"
          nameClass="text-slate-200"
        />
        <div className="bg-linear-to-b mt-2 flex h-14 w-full items-center justify-center rounded-t-xl border border-b-0 border-slate-400/45 from-slate-400/20 to-slate-400/5 shadow-lg sm:h-16">
          <span className="text-xl font-black tabular-nums text-slate-300 sm:text-2xl">2</span>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ y: 50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.3, type: 'spring', stiffness: 100 }}
      className="flex min-w-0 max-w-28 flex-1 flex-col items-center"
    >
      <PodiumPlayer
        winner={winner}
        size={100}
        imageClass="h-16 drop-shadow-[0_5px_10px_rgba(0,0,0,0.5)] sm:h-24 md:h-28"
        nameClass="text-orange-300"
      />
      <div className="bg-linear-to-b mt-2 flex h-12 w-full items-center justify-center rounded-t-xl border border-b-0 border-orange-500/45 from-orange-600/20 to-orange-600/5 shadow-lg">
        <span className="text-lg font-black tabular-nums text-orange-400 sm:text-xl">3</span>
      </div>
    </motion.div>
  );
};

const PodiumModal = ({ event, onClose }: Readonly<PodiumModalProps>) => {
  const { t, i18n } = useTranslation();

  useEffect(() => {
    if (!event) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [event, onClose]);

  if (!event) return null;

  const winners = getConfirmedWinners(event);
  const displayTitle =
    i18n.language.startsWith('en') && event.title_en ? event.title_en : event.title;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="z-1000 fixed inset-0 flex items-center justify-center bg-black/90 p-4 backdrop-blur-xl"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="podium-modal-title"
        initial={{ scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 20 }}
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[90dvh] w-full max-w-2xl flex-col items-center gap-6 overflow-y-auto overscroll-contain rounded-[2rem] border border-white/15 bg-[#0a0a0a] p-5 shadow-2xl sm:p-8 md:p-12"
      >
        <button
          aria-label={t('common.close', 'Cerrar')}
          type="button"
          onClick={onClose}
          className="focus-visible:outline-(--accent) absolute right-4 top-4 z-50 flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-xl text-white transition-colors hover:rotate-90 hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96] sm:right-6 sm:top-6"
        >
          <X aria-hidden="true" />
        </button>

        <div className="px-6 text-center">
          <h2
            id="podium-modal-title"
            className="text-balance text-2xl font-black uppercase tracking-tighter text-white sm:text-3xl"
          >
            {displayTitle}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-pretty text-xs italic text-slate-300 sm:text-sm">
            {winners.some(Boolean) ? t('contests.podium_congrats') : t('contests.results_pending')}
          </p>
        </div>

        <div className="relative mt-6 flex w-full items-end justify-center gap-2 pb-4 sm:mt-10 sm:gap-6 md:gap-8">
          <PodiumStep place={2} winner={winners[1]} />
          <PodiumStep place={1} winner={winners[0]} />
          <PodiumStep place={3} winner={winners[2]} />
        </div>
      </motion.div>
    </motion.div>
  );
};

const ContestGrid = ({
  isLoading,
  isError,
  onRetry,
  events,
  myRegistrations,
  registeringId,
  onRegister,
  onOpenPodium,
}: Readonly<ContestGridProps>) => {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="col-span-full flex justify-center py-20">
        <span className="animate-pulse text-2xl font-black uppercase tracking-tighter text-slate-300 sm:text-4xl">
          {t('contests.loading_events', 'Cargando eventos...')}
        </span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="col-span-full">
        <LoadError message={t('contests.load_error')} onRetry={onRetry} />
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="bg-white/2 col-span-full flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-white/15 py-20 text-center">
        <span className="mb-4 text-sm font-black uppercase tracking-widest text-slate-300">
          {t('contests.no_events')}
        </span>
        <Hourglass aria-hidden="true" className="animate-pulse text-4xl text-slate-400" />
      </div>
    );
  }

  const registrationSet = new Set(myRegistrations.map((r) => String(r.event_id)));

  return (
    <>
      {events.map((event) => (
        <ContestCard
          key={event.id}
          event={event}
          onRegister={onRegister}
          registering={registeringId === event.id}
          isRegistered={registrationSet.has(String(event.id))}
          onOpenPodium={onOpenPodium}
        />
      ))}
    </>
  );
};

export default function Contests({ embedded = false }: Readonly<{ embedded?: boolean }> = {}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();

  useSEO({
    title: t('seo.contests.title'),
    description: t('seo.contests.description'),
    keywords: t('seo.contests.keywords'),
    canonical: 'https://crystaltidessmp.net/contests',
    enabled: !embedded,
  });
  const [registering, setRegistering] = useState<string | number | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [selectedEventForPodium, setSelectedEventForPodium] = useState<ContestEvent | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const apiUrl = import.meta.env.VITE_API_URL || CONSTANTS.DEFAULT_API_URL;
  const confettiTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (confettiTimerRef.current) clearInterval(confettiTimerRef.current);
    };
  }, []);

  const queryClient = useQueryClient();

  const {
    data: events = [],
    isLoading,
    isLoadingError,
    refetch,
  } = useQuery<ContestEvent[]>({
    queryKey: ['eventsData'],
    queryFn: ({ signal }) => apiRequest('/events', contestsSchema, { auth: 'public', signal }),
    staleTime: 60_000,
  });

  const { data: myRegistrations = [] } = useQuery<Array<{ event_id: string }>>({
    queryKey: ['myRegistrations', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) return [];

      const regRes = await fetch(`${apiUrl}/events/my-registrations?userId=${user.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (regRes.ok) {
        const regData = await regRes.json();
        if (Array.isArray(regData)) return regData;
      }
      return [];
    },
    enabled: Boolean(user),
  });

  useEffect(() => {
    let ignore = false;
    const timer = setTimeout(() => {
      if (ignore) return;
      const targets = document.querySelectorAll(CONSTANTS.CARD_SELECTOR);
      if (targets.length > 0) {
        gsap.fromTo(
          CONSTANTS.CARD_SELECTOR,
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.5,
            stagger: 0.08,
            ease: 'power2.out',
            clearProps: 'all',
          },
        );
      }
    }, 100);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [events]);

  const triggerConfetti = () => {
    if (confettiTimerRef.current) clearInterval(confettiTimerRef.current);
    const duration = 3 * 1000;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };

    const interval = setInterval(() => {
      const timeLeft = animationEnd - Date.now();
      if (timeLeft <= 0) {
        clearInterval(interval);
        if (confettiTimerRef.current === interval) confettiTimerRef.current = null;
        return;
      }

      const particleCount = 50 * (timeLeft / duration);
      confetti({ ...defaults, particleCount, origin: { x: 0.2, y: 0.5 } });
      confetti({ ...defaults, particleCount, origin: { x: 0.8, y: 0.5 } });
    }, 250);
    confettiTimerRef.current = interval;
  };

  const extractResponseError = async (res: Response): Promise<string> => {
    const raw = await res.text();
    try {
      const data = JSON.parse(raw);
      if (typeof data?.error === 'string') return data.error;
      if (typeof data?.error?.message === 'string') return data.error.message;
      if (typeof data?.message === 'string') return data.message;
    } catch {
      /* non-JSON response */
    }
    return '';
  };

  const handleRegister = async (eventId: string | number) => {
    if (!user) {
      setShowLoginModal(true);
      return;
    }

    setFeedbackError(null);
    setRegistering(eventId);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) throw new Error('No hay sesión activa');

      const res = await fetch(`${apiUrl}/events/${eventId}/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ userId: user.id }),
      });

      if (!res.ok) {
        const errorText = await extractResponseError(res);
        if (errorText.includes('Ya estás inscrito')) {
          setFeedbackError(t('contests.already_registered'));
        } else {
          throw new Error(errorText || t('contests.registration_error'));
        }
      } else {
        triggerConfetti();
        queryClient.setQueryData<Array<{ event_id: string }>>(
          ['myRegistrations', user?.id],
          (prev) => [...(prev ?? []), { event_id: String(eventId) }],
        );
      }
    } catch (error: unknown) {
      console.error('Registration error:', error);
      const msg = error instanceof Error ? error.message : String(error);
      setFeedbackError(msg);
    } finally {
      setRegistering(null);
    }
  };

  return (
    <div className="min-h-dvh pt-24">
      <Section title={t('contests.title')}>
        <div className="mx-auto mb-12 max-w-3xl rounded-2xl border border-white/15 bg-white/5 p-6 text-center shadow-xl backdrop-blur-xl sm:p-8">
          <p className="text-pretty text-base/relaxed text-slate-200 sm:text-lg/relaxed">
            {t('contests.intro')}
          </p>
        </div>

        {feedbackError && (
          <div
            role="alert"
            className="mx-auto mb-8 flex max-w-2xl items-center justify-between gap-4 rounded-xl border border-red-500/40 bg-red-500/15 px-5 py-3 text-sm font-semibold text-red-200"
          >
            <span>{feedbackError}</span>
            <button
              type="button"
              aria-label={t('common.close', 'Cerrar')}
              onClick={() => setFeedbackError(null)}
              className="focus-visible:outline-(--accent) flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-red-200 hover:bg-red-500/20 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 px-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <ContestGrid
            isLoading={isLoading}
            isError={isLoadingError}
            onRetry={() => void refetch()}
            events={events}
            myRegistrations={myRegistrations}
            registeringId={registering}
            onRegister={handleRegister}
            onOpenPodium={setSelectedEventForPodium}
          />
        </div>

        <ConfirmationModal
          isOpen={showLoginModal}
          onClose={() => setShowLoginModal(false)}
          onConfirm={() => {
            setShowLoginModal(false);
            navigate('/login');
          }}
          title={t('login.title')}
          message={t('contests.login_required')}
          confirmText={t('login.sign_in_verb')}
          cancelText={t('common.cancel', 'Cancelar')}
        />
      </Section>

      <AnimatePresence>
        {selectedEventForPodium && (
          <PodiumModal
            event={selectedEventForPodium}
            onClose={() => setSelectedEventForPodium(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

import { useState, useCallback, useEffect, type MouseEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { HelpCircle, X, Compass, Copy } from 'lucide-react';
import Section from '../components/Layout/Section';
import { useTranslation } from 'react-i18next';
import { m as motion, AnimatePresence } from 'framer-motion';
import { getLocations, type WorldLocation } from '../services/locationService';
import Loader from '../components/UI/Loader';
import { useSEO } from '../hooks/useSEO';

const DEFAULT_TP_Y_COORDINATE = '70';
const TOAST_DURATION_MS = 2500;

/**
 * Parses a coordinate string to create a valid Minecraft /tp command.
 */
function getTpCommand(coordsStr: string): string {
  const matches = coordsStr.match(/-?\d+/g);
  if (matches && matches.length >= 2) {
    const x = matches[0];
    const y = matches.length >= 3 ? matches[1] : DEFAULT_TP_Y_COORDINATE;
    const z = matches.length >= 3 ? matches[2] : matches[1];
    return `/tp ${x} ${y} ${z}`;
  }
  return `/tp ${coordsStr}`;
}

/**
 * Splits text into its initial letter and remaining body for dropcap typography.
 */
function splitStoryText(text: string): { first: string; rest: string } {
  if (!text) return { first: '', rest: '' };
  const trimmed = text.trim();
  return {
    first: trimmed.charAt(0),
    rest: trimmed.slice(1),
  };
}

interface StoryDropcapTextProps {
  readonly text: string;
}

function StoryDropcapText({ text }: Readonly<StoryDropcapTextProps>) {
  const { first, rest } = splitStoryText(text);
  return (
    <p className="whitespace-pre-line text-start font-serif text-lg/relaxed italic text-amber-100/85 text-pretty">
      {first && (
        <span className="float-left mr-3 mt-1.5 border-b-2 border-amber-400/50 pb-1 font-serif text-5xl font-black leading-none text-amber-400 md:text-6xl">
          {first}
        </span>
      )}
      {rest}
    </p>
  );
}

function CodexCornerDecorations() {
  return (
    <div aria-hidden="true">
      <div className="pointer-events-none absolute left-4 top-4 z-30 size-8 rounded-tl-lg border-l-2 border-t-2 border-amber-500/30" />
      <div className="pointer-events-none absolute right-4 top-4 z-30 size-8 rounded-tr-lg border-r-2 border-t-2 border-amber-500/30" />
      <div className="pointer-events-none absolute bottom-4 left-4 z-30 size-8 rounded-bl-lg border-b-2 border-l-2 border-amber-500/30" />
      <div className="pointer-events-none absolute bottom-4 right-4 z-30 size-8 rounded-br-lg border-b-2 border-r-2 border-amber-500/30" />
    </div>
  );
}

interface StoryAuthorsListProps {
  readonly authors?: WorldLocation['authors'];
}

function StoryAuthorsList({ authors }: Readonly<StoryAuthorsListProps>) {
  const { t } = useTranslation();
  if (!authors || authors.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-3">
      {authors.map((auth) => (
        <div
          key={auth.name}
          className="group/author flex items-center gap-3 rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-2 transition-colors hover:bg-amber-500/15"
        >
          <img
            src={`https://minotar.net/helm/${auth.name}/100.png`}
            alt={auth.name}
            width={32}
            height={32}
            loading="lazy"
            decoding="async"
            className="sepia-15 size-8 rounded-lg shadow-lg filter"
          />
          <div className="flex flex-col">
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
              {t(`stories.roles.${auth.role}`)}
            </span>
            <span className="text-xs font-bold text-amber-100 transition-colors group-hover/author:text-amber-300">
              {auth.name}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

interface StoryCardProps {
  readonly place: WorldLocation;
  readonly onSelect: (id: number) => void;
  readonly onCopyCoords: (coords: string) => void;
}

function StoryCard({ place, onSelect, onCopyCoords }: Readonly<StoryCardProps>) {
  const { t } = useTranslation();
  const handleCoordsClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onCopyCoords(place.coords || '');
  };

  return (
    <article className="hover:shadow-(--accent)/10 hover:border-(--accent)/40 group relative w-full min-w-0 overflow-hidden rounded-3xl border border-white/15 bg-[#0a0a0a] text-left transition-colors duration-500 hover:-translate-y-2 hover:bg-white/5 hover:shadow-2xl">
      <button
        type="button"
        aria-label={t('stories.view_story', 'Ver historia: {{title}}', { title: place.title })}
        onClick={() => onSelect(place.id)}
        className="absolute inset-0 z-10 cursor-pointer rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
      />
      <div className="relative aspect-video w-full overflow-hidden bg-white/5">
        {place.is_coming_soon ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 backdrop-blur-sm">
            <div className="bg-linear-to-b absolute inset-0 from-transparent to-black/60" />
            <HelpCircle
              aria-hidden="true"
              className="relative z-10 size-14 animate-pulse text-slate-400"
            />
            <span className="relative z-10 mt-3 text-xs font-black uppercase tracking-[0.25em] text-slate-300">
              {t('stories.classified', 'Clasificado')}
            </span>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={handleCoordsClick}
              aria-label={t('stories.copy_coords_aria', 'Copiar coordenadas /tp {{coords}}', {
                coords: place.coords ?? '',
              })}
              className="hover:bg-(--accent) text-(--accent) group/coords absolute left-4 top-4 z-20 flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-black/85 px-3 py-1.5 text-[11px] font-black uppercase tracking-widest backdrop-blur-md transition-colors hover:text-black active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
            >
              <Compass
                aria-hidden="true"
                className="size-3.5 transition-transform duration-500 group-hover/coords:rotate-180"
              />
              <span className="tabular-nums">{place.coords}</span>
              <Copy
                aria-hidden="true"
                className="ml-1 size-3 opacity-75 group-hover/coords:opacity-100"
              />
            </button>
            <img
              src={place.image_url ?? ''}
              alt={place.title}
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-transform duration-700 group-hover:scale-110"
            />
            <div className="bg-linear-to-t absolute inset-0 from-[#0a0a0a] via-transparent to-transparent opacity-60 transition-opacity group-hover:opacity-40" />
          </>
        )}
      </div>
      <div className="flex flex-col gap-3 p-6 sm:p-8">
        <h3
          className={`text-2xl font-black text-balance transition-colors ${
            place.is_coming_soon ? 'text-slate-300' : 'group-hover:text-(--accent) text-white'
          }`}
        >
          {place.title}
        </h3>
        <p className="line-clamp-2 text-sm/relaxed font-medium italic text-slate-300 text-pretty">
          "{place.description}"
        </p>
      </div>
    </article>
  );
}

interface StoryModalProps {
  readonly place: WorldLocation;
  readonly onClose: () => void;
  readonly onCopyCoords: (coords: string) => void;
}

function StoryModal({ place, onClose, onCopyCoords }: Readonly<StoryModalProps>) {
  const { t } = useTranslation();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="z-1000 fixed inset-0 flex items-center justify-center bg-black/95 p-4 backdrop-blur-xl md:p-8"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="story-modal-title"
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-[2rem] border border-amber-500/25 bg-[#120f0a] shadow-[0_0_80px_rgba(0,0,0,0.8)] md:flex-row"
      >
        <CodexCornerDecorations />

        <button
          aria-label={t('common.close', 'Cerrar')}
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-50 flex size-11 cursor-pointer items-center justify-center rounded-full border border-amber-500/30 bg-black/60 text-xl text-amber-300 transition-colors hover:rotate-90 hover:bg-amber-500 hover:text-black active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) sm:right-6 sm:top-6"
        >
          <X aria-hidden="true" />
        </button>

        {/* Media Section */}
        <div className="relative h-52 w-full shrink-0 overflow-hidden bg-white/5 sm:h-72 md:h-auto md:w-1/2">
          {place.is_coming_soon ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <HelpCircle aria-hidden="true" className="size-24 animate-pulse text-slate-400" />
            </div>
          ) : (
            <img
              src={place.image_url ?? ''}
              alt={place.title}
              className="sepia-20 brightness-85 size-full object-cover filter transition-transform duration-700 hover:scale-105"
            />
          )}
          <div className="bg-linear-to-t md:bg-linear-to-r absolute inset-0 from-[#120f0a] via-transparent to-transparent" />
        </div>

        {/* Content Section */}
        <div className="custom-scrollbar flex w-full flex-col gap-8 overflow-y-auto overscroll-contain p-6 sm:p-8 md:w-1/2 md:p-12">
          <div className="flex flex-col gap-4">
            <button
              aria-label={t('stories.copy_coords_aria', 'Copiar coordenadas /tp')}
              type="button"
              onClick={() => onCopyCoords(place.coords || '')}
              className="group/modal-coords flex min-h-10 cursor-pointer items-center gap-2 self-start rounded-xl border border-amber-500/30 bg-amber-500/15 px-4 py-2 font-mono text-xs tracking-widest text-amber-300 tabular-nums transition-colors hover:bg-amber-500 hover:text-black active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
            >
              <Compass
                aria-hidden="true"
                className="size-4 transition-transform duration-500 group-hover/modal-coords:rotate-180"
              />
              <span>{place.coords}</span>
              <Copy
                aria-hidden="true"
                className="ml-1 size-3.5 opacity-75 group-hover/modal-coords:opacity-100"
              />
            </button>

            <h2
              id="story-modal-title"
              className="mb-2 font-serif text-3xl font-black uppercase leading-none tracking-tighter text-amber-100 text-balance sm:text-4xl md:text-5xl"
            >
              {place.title}
            </h2>

            <StoryAuthorsList authors={place.authors} />
          </div>

          <div className="h-px w-full bg-amber-500/15" />

          <StoryDropcapText text={place.long_description || ''} />
        </div>
      </motion.div>
    </motion.div>
  );
}

function EmptyStories() {
  const { t } = useTranslation();

  return (
    <div className="bg-white/2 flex flex-col items-center justify-center gap-6 rounded-3xl border-2 border-dashed border-white/15 py-20 text-center">
      <HelpCircle size={40} aria-hidden="true" className="text-slate-400" />
      <p className="text-sm font-bold uppercase tracking-widest text-slate-300 text-pretty">
        {t('stories.empty', 'Aún no hay historias registradas en el servidor.')}
      </p>
    </div>
  );
}

interface ToastNotificationProps {
  readonly message: string | null;
}

function ToastNotification({ message }: Readonly<ToastNotificationProps>) {
  return (
    <AnimatePresence>
      {message && (
        <motion.output
          initial={{ opacity: 0, y: 50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.9 }}
          className="z-1000 fixed bottom-6 right-6 flex items-center gap-3 rounded-2xl border border-amber-500/35 bg-[#120f0a] px-6 py-4 text-xs font-black uppercase tracking-widest text-amber-100 shadow-2xl backdrop-blur-md sm:bottom-10 sm:right-10"
        >
          <span className="size-2.5 animate-ping rounded-full bg-amber-500" aria-hidden="true" />
          {message}
        </motion.output>
      )}
    </AnimatePresence>
  );
}

export default function Stories({ embedded = false }: Readonly<{ embedded?: boolean }> = {}) {
  const { t } = useTranslation();
  const [selectedPlaceId, setSelectedPlaceId] = useState<number | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useSEO({
    title: 'Historias, Lore y Coordenadas del Mundo | CrystalTides SMP',
    description:
      'Descubre las crónicas, biomas abisales, monumentos y coordenadas /tp del mundo de CrystalTides SMP Java 1.21+.',
    keywords: 'lore minecraft, historias smp, coordenadas minecraft, crystaltides mundo',
    canonical: 'https://crystaltidessmp.net/stories',
    enabled: !embedded,
  });

  const { data: locations = [], isLoading: loading } = useQuery<WorldLocation[]>({
    queryKey: ['worldLocations'],
    queryFn: getLocations,
  });

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const copyCoords = useCallback(
    (coords: string) => {
      const tpCmd = getTpCommand(coords);
      navigator.clipboard.writeText(tpCmd);
      setToastMessage(`${t('stories.copied_prefix', 'Comando copiado:')} ${tpCmd}`);
    },
    [t],
  );

  const selectedPlace = locations.find((p) => p.id === selectedPlaceId);

  return (
    <Section title={t('stories.title')}>
      <div className="mx-auto mb-16 max-w-3xl rounded-2xl border border-white/15 bg-white/5 p-6 text-center shadow-xl backdrop-blur-xl sm:p-8">
        <p className="text-base/relaxed text-slate-200 text-pretty sm:text-lg/relaxed">
          {t('stories.intro')}
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center p-20">
          <Loader />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 px-4 md:grid-cols-2 lg:grid-cols-3">
          {locations.map((place) => (
            <StoryCard
              key={place.id}
              place={place}
              onSelect={setSelectedPlaceId}
              onCopyCoords={copyCoords}
            />
          ))}
        </div>
      )}

      {!loading && locations.length === 0 && <EmptyStories />}

      {/* Codex Modal Lightbox */}
      <AnimatePresence>
        {selectedPlace && (
          <StoryModal
            place={selectedPlace}
            onClose={() => setSelectedPlaceId(null)}
            onCopyCoords={copyCoords}
          />
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <ToastNotification message={toastMessage} />
    </Section>
  );
}

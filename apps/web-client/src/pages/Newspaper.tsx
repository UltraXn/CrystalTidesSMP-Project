import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import {
  Flame,
  Clock,
  Calendar,
  User,
  ArrowRight,
  RefreshCw,
  BookOpen,
  Newspaper as NewspaperIcon,
  Swords,
} from 'lucide-react';
import { supabase } from '../services/supabaseClient';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const TABS = {
  BLOG: 'blog',
  QUESTS: 'quests',
} as const;

type Translate = ReturnType<typeof useTranslation>['t'];

type TabType = (typeof TABS)[keyof typeof TABS];

const UI_STRINGS = {
  CMD_MISIONES: '/misiones',
} as const;

const STYLES = {
  BORDER_CARD: 'border-white/10',
  TEXT_ACCENT: 'text-(--accent)',
  BG_ACCENT: 'bg-(--accent)',
  GLASS_PANEL: 'bg-black/40 backdrop-blur-xl border border-white/10 shadow-xl',
} as const;

export interface NewspaperEdition {
  id: string;
  issue_number: number;
  issue_date: string;
  headline: string;
  front_page_summary: string;
  full_markdown: string;
  image?: string;
  likes_count: number;
  created_at: string;
}

export interface DailyQuest {
  id: number;
  quest_type: 'HUNT' | 'CRAFT' | 'EXPLORE' | 'COMMERCE';
  title: string;
  description: string;
  target: string;
  amount: number;
  reward_kc: number;
}

const isSafeImageUrl = (url: string): boolean => {
  let cleaned = '';
  for (let i = 0; i < url.length; i += 1) {
    const code = url.codePointAt(i);
    if (code !== undefined && code > 32 && code !== 127) {
      cleaned += url[i];
    }
  }
  return cleaned.startsWith('/') || /^https?:\/\//i.test(cleaned);
};

const DEFAULT_COVERS: readonly string[] = [
  'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80',
];

function getCoverImage(edition: NewspaperEdition, index = 0): string {
  if (edition.image && isSafeImageUrl(edition.image)) {
    return edition.image;
  }
  return DEFAULT_COVERS[Math.abs(index) % DEFAULT_COVERS.length];
}

function isLeadingNoise(codePoint: number, firstChar: string): boolean {
  if (/\s/.test(firstChar)) return true;
  if ((codePoint >= 48 && codePoint <= 57) || codePoint === 46) return true;
  return (
    (codePoint >= 0x1f300 && codePoint <= 0x1f9ff) || (codePoint >= 0x2600 && codePoint <= 0x26ff)
  );
}

function cleanTitle(rawHeadline: string | undefined | null, t: Translate): string {
  if (!rawHeadline) return t('newspaper.default_headline');
  let title = rawHeadline.replace(/^#+\s*/, '').trim();
  while (title.length > 0) {
    const codePoint = title.codePointAt(0);
    if (!codePoint || !isLeadingNoise(codePoint, title[0])) {
      break;
    }
    const charLen = codePoint > 0xffff ? 2 : 1;
    title = title.slice(charLen);
  }
  return title.trim();
}

async function fetchLatestNewspaper(): Promise<NewspaperEdition | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/ai/newspaper/latest`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchNewspaperArchive(): Promise<NewspaperEdition[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/ai/newspaper/archive?limit=15`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.editions ?? [];
  } catch {
    return [];
  }
}

async function fetchDailyQuests(): Promise<DailyQuest[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/ai/quests/daily`);
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

function renderImageBlock(trimmed: string, key: string, t: Translate): ReactNode {
  const match = /^!\[(.*?)\]\((.*?)\)$/.exec(trimmed);
  if (!match || !isSafeImageUrl(match[2])) {
    return null;
  }
  const altText = match[1] || t('newspaper.image_alt');
  return (
    <figure key={key} className="my-6 space-y-2">
      <img
        src={match[2]}
        alt={altText}
        className="max-h-137.5 w-full rounded-2xl border border-white/10 object-cover shadow-2xl transition-transform hover:scale-[1.01]"
      />
      {match[1] ? (
        <figcaption className="text-center font-mono text-xs italic text-slate-300">
          {match[1]}
        </figcaption>
      ) : null}
    </figure>
  );
}

function renderHeading(trimmed: string, key: string, t: Translate): ReactNode {
  const cleanHeading = cleanTitle(trimmed, t);
  if (cleanHeading.toLowerCase().includes('titular sensacionalista') && cleanHeading.length < 35) {
    return null;
  }

  return (
    <h3
      key={key}
      className="flex items-center gap-3 text-balance border-b border-white/15 pb-3 pt-8 text-2xl font-black tracking-tight text-white sm:text-3xl"
    >
      {cleanHeading}
    </h3>
  );
}

function renderListBlock(trimmed: string, key: string): ReactNode {
  const items = trimmed.split('\n').filter(Boolean);
  return (
    <ul
      key={key}
      className="border-(--accent)/25 bg-(--accent)/5 my-4 list-disc space-y-2 rounded-2xl border p-4 ps-8"
    >
      {items.map((it) => {
        const itemText = it.replace(/^[-*]\s*/, '').trim();
        return (
          <li
            key={`it_${itemText.slice(0, 20)}_${itemText.length}`}
            className="text-pretty text-sm text-slate-200 sm:text-base"
          >
            {itemText}
          </li>
        );
      })}
    </ul>
  );
}

function renderParagraph(trimmed: string, key: string, t: Translate): ReactNode {
  const parts: ReactNode[] = [];
  let lastIdx = 0;
  const imageRegex = /!\[(.*?)\]\((.*?)\)/g;
  let imgMatch: RegExpExecArray | null = imageRegex.exec(trimmed);

  while (imgMatch !== null) {
    if (imgMatch.index > lastIdx) {
      parts.push(trimmed.substring(lastIdx, imgMatch.index));
    }
    const [, altText, imageUrl] = imgMatch;
    if (isSafeImageUrl(imageUrl)) {
      parts.push(
        <img
          key={`img_inline_${imgMatch.index}`}
          src={imageUrl}
          alt={altText || t('newspaper.inline_image_alt')}
          className="max-h-100 my-4 w-full rounded-2xl border border-white/10 object-cover shadow-xl"
        />,
      );
    }
    lastIdx = imgMatch.index + imgMatch[0].length;
    imgMatch = imageRegex.exec(trimmed);
  }

  if (lastIdx < trimmed.length) {
    parts.push(trimmed.substring(lastIdx));
  }

  const content = parts.length > 0 ? parts : trimmed;

  return (
    <p key={key} className="text-pretty text-base/relaxed font-normal text-slate-200 sm:text-lg">
      {content}
    </p>
  );
}

function renderMarkdownBlock(para: string, t: Translate): ReactNode {
  const trimmed = para.trim();
  const elementKey = `para_${trimmed.slice(0, 15)}_${trimmed.length}`;

  if (trimmed.startsWith('![')) {
    return renderImageBlock(trimmed, elementKey, t);
  }

  if (trimmed.startsWith('# ') || trimmed.startsWith('## ') || trimmed.startsWith('### ')) {
    return renderHeading(trimmed, elementKey, t);
  }

  if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
    return renderListBlock(trimmed, elementKey);
  }

  return renderParagraph(trimmed, elementKey, t);
}

/**
 * Renderizador de Markdown Enriquecido estilo Blog con soporte de Imágenes Inline `![alt](url)`
 */
export function RichBlogMarkdownRenderer({ markdown }: Readonly<{ readonly markdown: string }>) {
  const { t } = useTranslation();
  if (!markdown) return null;

  const paragraphs = markdown.split('\n\n').filter(Boolean);

  return (
    <div className="space-y-6 text-base/relaxed text-gray-200 sm:text-lg">
      {paragraphs.map((para) => renderMarkdownBlock(para, t))}
    </div>
  );
}

function DailyQuestCard({ quest }: Readonly<{ readonly quest: DailyQuest }>) {
  const { t } = useTranslation();
  return (
    <div className={`rounded-3xl p-6 ${STYLES.GLASS_PANEL} space-y-4`}>
      <div className="flex items-center justify-between">
        <span
          className={`bg-(--accent)/10 rounded-full px-3 py-1 ${STYLES.TEXT_ACCENT} border-(--accent)/35 border font-mono text-[11px] font-bold uppercase`}
        >
          {quest.quest_type}
        </span>
        <span className={`font-mono text-xs font-black tabular-nums ${STYLES.TEXT_ACCENT}`}>
          +{quest.reward_kc} KC
        </span>
      </div>

      <div>
        <h3 className="mb-1 text-balance text-lg font-bold text-white">{quest.title}</h3>
        <p className="text-pretty text-xs/relaxed text-slate-300">{quest.description}</p>
      </div>

      <div className="flex items-center justify-between border-t border-white/15 pt-3 font-mono text-[11px] tabular-nums text-slate-300">
        <span>{t('newspaper.quests.target', { target: quest.target, amount: quest.amount })}</span>
        <span className={STYLES.TEXT_ACCENT}>{UI_STRINGS.CMD_MISIONES}</span>
      </div>
    </div>
  );
}

function DailyQuestsBoard({
  quests,
  isLoading,
}: Readonly<{
  readonly quests?: DailyQuest[];
  readonly isLoading: boolean;
}>) {
  const { t } = useTranslation();
  if (isLoading) {
    return (
      <div className="py-16 text-center text-sm text-gray-400">
        <RefreshCw className={`size-8 ${STYLES.TEXT_ACCENT} mx-auto mb-4 animate-spin`} />
        {t('newspaper.quests.loading_today')}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-3xl font-black uppercase tracking-tight text-white">
          {t('newspaper.quests.board_title')}
        </h2>
        <p className="text-sm text-gray-400">
          {t('newspaper.quests.hint_before')}{' '}
          <code className={STYLES.TEXT_ACCENT}>{UI_STRINGS.CMD_MISIONES}</code>{' '}
          {t('newspaper.quests.hint_after')}
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {quests?.map((q) => (
          <DailyQuestCard key={q.id} quest={q} />
        ))}
      </div>
    </div>
  );
}

function ArticleReaderHeader({
  edition,
  hasLiked,
  onLike,
}: Readonly<{
  readonly edition: NewspaperEdition;
  readonly hasLiked: boolean;
  readonly onLike: (id: string) => void;
}>) {
  const { t } = useTranslation();
  const extraLikes = hasLiked ? 1 : 0;
  const likeBtnClass = hasLiked
    ? `${STYLES.BG_ACCENT} text-black shadow-lg shadow-(--accent)/20`
    : 'bg-white/10 text-gray-300 hover:bg-white/20';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`bg-(--accent)/10 rounded-full px-3 py-1 ${STYLES.TEXT_ACCENT} border-(--accent)/35 border font-mono text-xs font-bold tabular-nums`}
        >
          {t('newspaper.edition', { number: edition.issue_number })}
        </span>
        <span className="flex items-center gap-1 text-xs tabular-nums text-slate-300">
          <Clock aria-hidden="true" className={`size-3.5 ${STYLES.TEXT_ACCENT}`} />{' '}
          {edition.issue_date}
        </span>
      </div>

      <h1 className="text-balance text-[clamp(1.85rem,1.3rem+2.2vw,3rem)]/tight font-black tracking-tight text-white">
        {cleanTitle(edition.headline, t)}
      </h1>

      <div className="flex flex-wrap items-center justify-between gap-4 border-y border-white/15 py-4">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="bg-(--accent)/20 border-(--accent)/40 flex size-10 items-center justify-center rounded-full border font-bold text-white"
          >
            <User className={`size-5 ${STYLES.TEXT_ACCENT}`} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white">
              {t('newspaper.official_press')}
            </p>
            <p className="text-[11px] text-slate-300">CrystalTides SMP</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onLike(edition.id)}
          className={`focus-visible:outline-(--accent) flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-5 py-2 text-xs font-bold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96] ${likeBtnClass}`}
        >
          <Flame aria-hidden="true" className="size-4" />
          {t('newspaper.likes', { total: edition.likes_count + extraLikes })}
        </button>
      </div>
    </div>
  );
}

function ArticleReader({
  edition,
  hasLiked,
  onLike,
}: Readonly<{
  readonly edition: NewspaperEdition;
  readonly hasLiked: boolean;
  readonly onLike: (id: string) => void;
}>) {
  return (
    <article className={`space-y-8 ${STYLES.GLASS_PANEL} rounded-3xl p-8 shadow-2xl sm:p-12`}>
      <ArticleReaderHeader edition={edition} hasLiked={hasLiked} onLike={onLike} />

      <div className="relative aspect-video overflow-hidden rounded-3xl border border-white/10 shadow-2xl">
        <img
          src={getCoverImage(edition)}
          alt={edition.headline}
          className="size-full object-cover"
        />
        <div className="bg-linear-to-t absolute inset-0 from-black/80 via-transparent to-transparent" />
      </div>

      <RichBlogMarkdownRenderer markdown={edition.full_markdown} />
    </article>
  );
}

function HeroArticleCard({
  hero,
  likes,
  onRead,
  onLike,
}: Readonly<{
  readonly hero: NewspaperEdition;
  readonly likes: number;
  readonly onRead: (art: NewspaperEdition) => void;
  readonly onLike: (id: string) => void;
}>) {
  const { t } = useTranslation();
  const headline = cleanTitle(hero.headline, t);

  return (
    <article className="group space-y-6">
      <div className="relative aspect-video overflow-hidden rounded-3xl border border-white/10 bg-black/60 shadow-2xl">
        <img
          src={getCoverImage(hero, 0)}
          alt={headline}
          className="group-hover:scale-103 size-full object-cover transition-transform duration-1000"
        />
        <div className="bg-linear-to-t absolute inset-0 from-black via-black/30 to-transparent" />
        <span
          className={`absolute left-4 top-4 rounded-full border border-white/15 bg-black/85 px-4 py-1.5 text-xs font-black tabular-nums backdrop-blur-md sm:left-6 sm:top-6 ${STYLES.TEXT_ACCENT} flex items-center gap-1.5 uppercase tracking-widest`}
        >
          <NewspaperIcon aria-hidden="true" className="size-3.5" />{' '}
          {t('newspaper.featured_edition', { number: hero.issue_number })}
        </span>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums text-slate-300">
          <span className="flex items-center gap-1">
            <Calendar aria-hidden="true" className={`size-3.5 ${STYLES.TEXT_ACCENT}`} />{' '}
            {hero.issue_date}
          </span>
          <span aria-hidden="true">•</span>
          <span className="flex items-center gap-1">
            <User aria-hidden="true" className={`size-3.5 ${STYLES.TEXT_ACCENT}`} />{' '}
            {t('newspaper.author')}
          </span>
        </div>

        <h1 className="group-hover:text-(--accent) text-balance text-[clamp(1.85rem,1.3rem+2.2vw,3rem)]/tight font-black tracking-tight text-white transition-colors">
          {headline}
        </h1>

        <p className="text-pretty text-base/relaxed font-normal text-slate-200 sm:text-lg">
          {hero.front_page_summary}
        </p>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <button
            type="button"
            onClick={() => onRead(hero)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-2xl px-6 py-3.5 ${STYLES.BG_ACCENT} shadow-(--accent)/20 focus-visible:outline-offset-3 focus-visible:outline-(--accent) cursor-pointer text-xs font-black uppercase tracking-widest text-black shadow-lg transition-transform hover:scale-105 focus-visible:outline-2 active:scale-[0.96]`}
          >
            {t('newspaper.read_full')} <ArrowRight aria-hidden="true" className="size-4" />
          </button>

          <button
            type="button"
            onClick={() => onLike(hero.id)}
            className="focus-visible:outline-offset-3 focus-visible:outline-(--accent) flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-5 py-3.5 text-xs font-bold tabular-nums text-slate-200 transition-colors hover:bg-white/20 focus-visible:outline-2 active:scale-[0.96]"
          >
            <Flame aria-hidden="true" className="size-4 text-amber-400" />
            {t('newspaper.likes', { total: likes })}
          </button>
        </div>
      </div>
    </article>
  );
}

function CatalogCard({
  art,
  idx,
  onSelect,
}: Readonly<{
  readonly art: NewspaperEdition;
  readonly idx: number;
  readonly onSelect: (art: NewspaperEdition) => void;
}>) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={() => onSelect(art)}
      className="hover:border-(--accent)/40 focus-visible:outline-(--accent) group flex min-w-0 cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border border-white/15 bg-black/45 text-left shadow-xl backdrop-blur-xl transition-[border-color,transform] duration-300 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98]"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-black/50">
        <img
          src={getCoverImage(art, idx + 1)}
          alt={art.headline}
          loading="lazy"
          decoding="async"
          className="group-hover:scale-108 size-full object-cover transition-transform duration-700"
        />
        <div
          className={`absolute left-4 top-4 rounded-full border border-white/15 bg-black/85 px-3 py-1 text-[11px] font-black tabular-nums backdrop-blur-md ${STYLES.TEXT_ACCENT} uppercase tracking-widest`}
        >
          {t('newspaper.edition', { number: art.issue_number })}
        </div>
      </div>

      <div className="flex grow flex-col justify-between space-y-3 p-6">
        <div className="space-y-2">
          <span className="font-mono text-[11px] tabular-nums text-slate-300">
            {art.issue_date}
          </span>
          <h3 className="group-hover:text-(--accent) line-clamp-2 text-balance text-base/snug font-bold text-white transition-colors">
            {cleanTitle(art.headline, t)}
          </h3>
          <p className="line-clamp-3 text-pretty text-xs/relaxed text-slate-300">
            {art.front_page_summary}
          </p>
        </div>

        <div
          className={`flex items-center justify-between border-t border-white/15 pt-3 text-xs font-bold ${STYLES.TEXT_ACCENT}`}
        >
          <span>{t('newspaper.read_news')}</span>
          <ArrowRight
            aria-hidden="true"
            className="size-4 transition-transform group-hover:translate-x-1"
          />
        </div>
      </div>
    </button>
  );
}

function ArticlesCatalog({
  articles,
  onSelect,
}: Readonly<{
  readonly articles: NewspaperEdition[];
  readonly onSelect: (art: NewspaperEdition) => void;
}>) {
  const { t } = useTranslation();
  if (articles.length === 0) {
    return <p className="text-sm text-gray-400">{t('newspaper.no_archive')}</p>;
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      {articles.map((art, idx) => (
        <CatalogCard key={art.id} art={art} idx={idx} onSelect={onSelect} />
      ))}
    </div>
  );
}

function SidebarQuestsList({
  quests,
  isLoading,
}: Readonly<{
  readonly quests?: DailyQuest[];
  readonly isLoading: boolean;
}>) {
  const { t } = useTranslation();
  if (isLoading) {
    return (
      <div className="p-6 text-center text-xs text-gray-400">
        <RefreshCw className={`size-5 ${STYLES.TEXT_ACCENT} mx-auto mb-2 animate-spin`} />
        {t('newspaper.quests.loading')}
      </div>
    );
  }

  if (!quests || quests.length === 0) {
    return <p className="text-xs text-gray-400">{t('newspaper.quests.empty')}</p>;
  }

  return (
    <div className="space-y-3">
      {quests.slice(0, 3).map((quest) => (
        <div key={quest.id} className="space-y-2 rounded-2xl border border-white/5 bg-white/5 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-white">{quest.title}</span>
            <span className={`${STYLES.TEXT_ACCENT} font-mono font-bold`}>
              +{quest.reward_kc} KC
            </span>
          </div>
          <p className="line-clamp-2 text-xs/relaxed text-gray-400">{quest.description}</p>
        </div>
      ))}
    </div>
  );
}

function RecentEditionsList({
  articles,
  onSelectArticle,
}: Readonly<{
  readonly articles: NewspaperEdition[];
  readonly onSelectArticle: (art: NewspaperEdition) => void;
}>) {
  const { t } = useTranslation();
  if (articles.length === 0) return null;

  return (
    <div className={`rounded-3xl p-6 ${STYLES.GLASS_PANEL} space-y-4`}>
      <h2 className="flex items-center gap-2 border-b border-white/15 pb-3 text-base font-black uppercase tracking-wider text-white">
        <BookOpen aria-hidden="true" className={`size-4 ${STYLES.TEXT_ACCENT}`} />{' '}
        {t('newspaper.recent_editions')}
      </h2>

      <div className="space-y-3">
        {articles.slice(0, 4).map((art, idx) => (
          <button
            type="button"
            key={art.id}
            onClick={() => onSelectArticle(art)}
            className="focus-visible:outline-(--accent) group flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <img
              src={getCoverImage(art, idx + 1)}
              alt={art.headline}
              width={56}
              height={56}
              loading="lazy"
              decoding="async"
              className="size-14 shrink-0 rounded-xl border border-white/15 object-cover"
            />
            <div className="min-w-0 grow">
              <span className={`font-mono text-[11px] tabular-nums ${STYLES.TEXT_ACCENT}`}>
                {t('newspaper.edition', { number: art.issue_number })}
              </span>
              <h3 className="group-hover:text-(--accent) line-clamp-1 text-xs font-bold text-white transition-colors">
                {cleanTitle(art.headline, t)}
              </h3>
              <span className="text-[11px] tabular-nums text-slate-300">{art.issue_date}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function SidebarWidgets({
  dailyQuests,
  loadingQuests,
  allArticles,
  onSelectArticle,
}: Readonly<{
  readonly dailyQuests?: DailyQuest[];
  readonly loadingQuests: boolean;
  readonly allArticles: NewspaperEdition[];
  readonly onSelectArticle: (art: NewspaperEdition) => void;
}>) {
  const { t } = useTranslation();
  return (
    <div className="sticky top-28 space-y-8 lg:col-span-4">
      <div className={`rounded-3xl p-6 ${STYLES.GLASS_PANEL} space-y-4`}>
        <div className="flex items-center justify-between border-b border-white/15 pb-3">
          <h2 className="flex items-center gap-2 text-base font-black uppercase tracking-wider text-white">
            <Swords aria-hidden="true" className={`size-4 ${STYLES.TEXT_ACCENT}`} />{' '}
            {t('newspaper.quests.daily')}
          </h2>
          <span
            className={`font-mono text-[11px] ${STYLES.TEXT_ACCENT} bg-(--accent)/10 border-(--accent)/35 rounded-full border px-2 py-0.5`}
          >
            {UI_STRINGS.CMD_MISIONES}
          </span>
        </div>

        <SidebarQuestsList quests={dailyQuests} isLoading={loadingQuests} />
      </div>

      <RecentEditionsList articles={allArticles} onSelectArticle={onSelectArticle} />
    </div>
  );
}

function MainArticlesFeed({
  readingEdition,
  loadingLatest,
  activeHero,
  allArticles,
  hasLiked,
  likes,
  onLike,
  onSelectEdition,
}: Readonly<{
  readonly readingEdition: NewspaperEdition | null;
  readonly loadingLatest: boolean;
  readonly activeHero: NewspaperEdition | null;
  readonly allArticles: NewspaperEdition[];
  readonly hasLiked: boolean;
  readonly likes: number;
  readonly onLike: (id: string) => void;
  readonly onSelectEdition: (art: NewspaperEdition) => void;
}>) {
  const { t } = useTranslation();
  if (readingEdition) {
    return <ArticleReader edition={readingEdition} hasLiked={hasLiked} onLike={onLike} />;
  }

  return (
    <div className="space-y-12">
      {loadingLatest && (
        <div className={`rounded-3xl p-16 text-center ${STYLES.GLASS_PANEL}`}>
          <RefreshCw className={`size-8 ${STYLES.TEXT_ACCENT} mx-auto mb-4 animate-spin`} />
          <p className="text-sm text-gray-400">{t('newspaper.loading_article')}</p>
        </div>
      )}

      {!loadingLatest && activeHero && (
        <HeroArticleCard hero={activeHero} likes={likes} onRead={onSelectEdition} onLike={onLike} />
      )}

      <div className="space-y-6 border-t border-white/15 pt-6">
        <h2 className="flex items-center gap-2 text-balance text-2xl font-black uppercase tracking-tight text-white">
          <BookOpen aria-hidden="true" className={`size-6 ${STYLES.TEXT_ACCENT}`} />{' '}
          {t('newspaper.catalog')}
        </h2>

        <ArticlesCatalog articles={allArticles} onSelect={onSelectEdition} />
      </div>
    </div>
  );
}

function TabNavigation({
  activeTab,
  questCount,
  showReturn,
  onTabChange,
  onReturn,
}: Readonly<{
  readonly activeTab: TabType;
  readonly questCount: number;
  readonly showReturn: boolean;
  readonly onTabChange: (tab: TabType) => void;
  readonly onReturn: () => void;
}>) {
  const { t } = useTranslation();
  const blogTabStyle =
    activeTab === TABS.BLOG
      ? `${STYLES.BG_ACCENT} text-black shadow-lg shadow-(--accent)/20`
      : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10';

  const questsTabStyle =
    activeTab === TABS.QUESTS
      ? `${STYLES.BG_ACCENT} text-black shadow-lg shadow-(--accent)/20`
      : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10';

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-pressed={activeTab === TABS.BLOG}
          onClick={() => onTabChange(TABS.BLOG)}
          className={`focus-visible:outline-(--accent) flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-6 py-3 text-xs font-black uppercase tracking-widest transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96] ${blogTabStyle}`}
        >
          <NewspaperIcon aria-hidden="true" className="size-4" /> {t('newspaper.tab_news')}
        </button>
        <button
          type="button"
          aria-pressed={activeTab === TABS.QUESTS}
          onClick={() => onTabChange(TABS.QUESTS)}
          className={`focus-visible:outline-(--accent) flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-6 py-3 text-xs font-black uppercase tabular-nums tracking-widest transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96] ${questsTabStyle}`}
        >
          <Swords aria-hidden="true" className="size-4" />{' '}
          {t('newspaper.tab_quests', { total: questCount })}
        </button>
      </div>

      {showReturn && (
        <button
          type="button"
          onClick={onReturn}
          className={`min-h-10 cursor-pointer font-mono text-xs ${STYLES.TEXT_ACCENT} focus-visible:outline-(--accent) flex items-center gap-1 rounded-lg px-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2`}
        >
          ← {t('newspaper.back_to_cover')}
        </button>
      )}
    </div>
  );
}

function resolveLikesCount(activeHero: NewspaperEdition | null, hasLiked: boolean): number {
  if (!activeHero) return 0;
  return activeHero.likes_count + (hasLiked ? 1 : 0);
}

export function NewspaperSection() {
  const [activeTab, setActiveTab] = useState<TabType>(TABS.BLOG);
  const [readingEdition, setReadingEdition] = useState<NewspaperEdition | null>(null);
  const [likedEditions, setLikedEditions] = useState<Record<string, boolean>>({});
  const navigate = useNavigate();

  const { data: latestEdition, isLoading: loadingLatest } = useQuery({
    queryKey: ['latest-newspaper-edition'],
    queryFn: fetchLatestNewspaper,
  });

  const { data: archiveEditions } = useQuery({
    queryKey: ['newspaper-archive-list'],
    queryFn: fetchNewspaperArchive,
  });

  const { data: dailyQuests, isLoading: loadingQuests } = useQuery({
    queryKey: ['daily-quests-list'],
    queryFn: fetchDailyQuests,
  });

  const activeHero = latestEdition ?? archiveEditions?.[0] ?? null;
  const allArticles = archiveEditions ? archiveEditions.filter((a) => a.id !== activeHero?.id) : [];

  const activeEdition = readingEdition ?? activeHero;
  const targetId = activeEdition?.id;
  const hasLiked = Boolean(targetId && likedEditions[targetId]);
  const likes = resolveLikesCount(activeEdition, hasLiked);

  const handleLike = async (editionId: string) => {
    if (likedEditions[editionId]) return;
    // El servidor solo acepta un like por cuenta: sin sesión, al login
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      navigate('/login');
      return;
    }
    setLikedEditions((prev) => ({ ...prev, [editionId]: true }));
    try {
      const res = await fetch(`${API_BASE_URL}/ai/newspaper/${editionId}/like`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) {
        setLikedEditions((prev) => ({ ...prev, [editionId]: false }));
      }
    } catch (err) {
      console.warn('Error al enviar like:', err);
      setLikedEditions((prev) => ({ ...prev, [editionId]: false }));
    }
  };

  const handleTabSelect = (tab: TabType) => {
    setActiveTab(tab);
    if (tab === TABS.BLOG) {
      setReadingEdition(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-10">
      <TabNavigation
        activeTab={activeTab}
        questCount={dailyQuests?.length ?? 0}
        showReturn={Boolean(readingEdition)}
        onTabChange={handleTabSelect}
        onReturn={() => setReadingEdition(null)}
      />

      {activeTab === TABS.QUESTS ? (
        <DailyQuestsBoard quests={dailyQuests} isLoading={loadingQuests} />
      ) : (
        <div className="grid items-start gap-10 lg:grid-cols-12">
          <div className="space-y-12 lg:col-span-8">
            <MainArticlesFeed
              readingEdition={readingEdition}
              loadingLatest={loadingLatest}
              activeHero={activeHero}
              allArticles={allArticles}
              hasLiked={hasLiked}
              likes={likes}
              onLike={handleLike}
              onSelectEdition={setReadingEdition}
            />
          </div>

          <SidebarWidgets
            dailyQuests={dailyQuests}
            loadingQuests={loadingQuests}
            allArticles={allArticles}
            onSelectArticle={setReadingEdition}
          />
        </div>
      )}
    </div>
  );
}

export default function NewspaperPage() {
  return (
    <div className="min-h-dvh bg-[#07090e] px-4 pb-16 pt-24 text-white">
      <NewspaperSection />
    </div>
  );
}

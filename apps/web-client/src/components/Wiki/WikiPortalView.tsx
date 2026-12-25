import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { ArrowRight, BookOpen, Search } from 'lucide-react';
import type { WikiArticle } from '../../services/wikiService';
import AccentTitle from '../UI/AccentTitle';
import { WIKI_CATEGORY_ICONS, getWikiCategoryIcon, getWikiCategoryLabel } from './wikiCategories';

interface CategoryCounts {
  readonly bosses: number;
  readonly hostiles: number;
  readonly critters: number;
  readonly guides: number;
}

interface WikiPortalViewProps {
  readonly portalArticles: WikiArticle[];
  readonly portalSearch: string;
  readonly onSearchChange: (query: string) => void;
  readonly categoryCounts: CategoryCounts;
}

function buildCategoryStats(t: TFunction, counts: CategoryCounts) {
  return [
    {
      category: 'bosses',
      count: counts.bosses,
      unit: t('wiki.portal.bosses_unit', 'Jefes'),
      title: t('wiki.portal.bosses_title', 'Jefes Imperiales'),
      description: t(
        'wiki.portal.bosses_desc',
        'Bosses míticos con múltiples fases y botines épicos.',
      ),
    },
    {
      category: 'mobs_hostiles',
      count: counts.hostiles,
      unit: t('wiki.portal.hostiles_unit', 'Mobs'),
      title: t('wiki.portal.hostiles_title', 'Hostiles Míticos'),
      description: t(
        'wiki.portal.hostiles_desc',
        'Depredadores y constructos que patrullan el mundo.',
      ),
    },
    {
      category: 'mobs_pacificos',
      count: counts.critters,
      unit: t('wiki.portal.critters_unit', 'Especies'),
      title: t('wiki.portal.critters_title', 'Fauna & Compañeros'),
      description: t('wiki.portal.critters_desc', 'Criaturas pacíficas y mascotas domesticables.'),
    },
    {
      category: 'guias_generales',
      count: counts.guides,
      unit: t('wiki.portal.guides_unit', 'Guías'),
      title: t('wiki.portal.guides_title', 'Guías & Servidor'),
      description: t('wiki.portal.guides_desc', 'Comandos esenciales y sistema de KilluCoins.'),
    },
  ];
}

function ArticleRow({ article, position }: Readonly<{ article: WikiArticle; position: number }>) {
  const { t } = useTranslation();
  const Icon = WIKI_CATEGORY_ICONS[article.category] ?? BookOpen;

  return (
    <li>
      <Link
        to={`/wiki/${article.slug}`}
        className="focus-visible:outline-(--accent) min-h-23 group flex items-center gap-4 px-4 py-5 transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:-outline-offset-2 sm:gap-6 sm:px-6"
      >
        <span
          aria-hidden="true"
          className="text-(--accent) w-6 shrink-0 text-[13px] font-medium tabular-nums"
        >
          {String(position).padStart(2, '0')}
        </span>
        <Icon size={18} aria-hidden="true" className="shrink-0 text-gray-200" />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px]/snug font-semibold text-white">
            {article.title}
            {article.model_3d_url && (
              <span className="text-(--accent) ml-2.5 text-xs font-medium">3D</span>
            )}
          </span>
          <span className="mt-1 block text-[13px] text-gray-300">
            {getWikiCategoryLabel(t, article.category)}
            {article.boss_mod_name && ` • ${article.boss_mod_name}`}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1 text-[13px] font-semibold tabular-nums sm:flex-row sm:items-center sm:gap-4">
          {article.boss_hp && <span className="text-white">{article.boss_hp}</span>}
          {article.boss_kc_reward ? (
            <span className="sm:w-26 text-right text-amber-400">+{article.boss_kc_reward} KC</span>
          ) : null}
        </span>
        <ArrowRight
          size={16}
          aria-hidden="true"
          className="shrink-0 text-gray-300 transition-transform group-hover:translate-x-1 group-hover:text-white"
        />
      </Link>
    </li>
  );
}

export default function WikiPortalView({
  portalArticles,
  portalSearch,
  onSearchChange,
  categoryCounts,
}: Readonly<WikiPortalViewProps>) {
  const { t } = useTranslation();

  return (
    <>
      <ul className="grid grid-cols-1 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
        {buildCategoryStats(t, categoryCounts).map((stat) => {
          const Icon = getWikiCategoryIcon(stat.category);
          return (
            <li key={stat.category} className="border-l border-white/10 px-5">
              <p className="flex items-baseline gap-2.5">
                <span className="text-6xl/none font-extrabold tabular-nums tracking-tight text-white">
                  {stat.count}
                </span>
                <span className="text-(--accent) text-xs font-semibold uppercase tracking-wider">
                  {stat.unit}
                </span>
              </p>
              <h2 className="mt-5 flex items-center gap-2.5 text-[21px]/tight font-extrabold tracking-tight text-white">
                <Icon size={16} aria-hidden="true" className="text-(--accent) shrink-0" />
                {stat.title}
              </h2>
              <p className="mt-3 text-pretty text-sm/relaxed text-gray-300">{stat.description}</p>
            </li>
          );
        })}
      </ul>

      <div className="mt-18 flex flex-col items-start justify-between gap-6 pb-8 md:flex-row md:items-end">
        <div>
          <h2 className="section-title">
            <AccentTitle
              title={t('wiki.portal.index_title', 'Índice Maestro de Artículos')}
              accent={t('wiki.portal.index_title_accent')}
            />
          </h2>
          <p className="mt-4 text-pretty text-base text-gray-300">
            {t(
              'wiki.portal.index_desc',
              'Selecciona cualquier entidad o guía de la lista o desde la barra lateral.',
            )}
          </p>
        </div>
        <div className="md:w-75 relative w-full shrink-0">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-300"
          />
          <input
            type="text"
            aria-label={t('wiki.portal.search_label', 'Buscar artículos o guías por título o mod')}
            placeholder={t('wiki.portal.search_placeholder', 'Buscar por título o mod...')}
            value={portalSearch}
            onChange={(e) => onSearchChange(e.target.value)}
            className="bg-(--surface-medium) focus:border-(--accent) focus-visible:outline-(--accent) min-h-12 w-full rounded-lg border border-white/35 py-3 pl-11 pr-4 text-sm text-white transition-colors placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2"
          />
        </div>
      </div>

      <ol className="divide-y divide-white/10 border-y border-white/10">
        {portalArticles.map((article, index) => (
          <ArticleRow key={article.id} article={article} position={index + 1} />
        ))}
      </ol>
    </>
  );
}

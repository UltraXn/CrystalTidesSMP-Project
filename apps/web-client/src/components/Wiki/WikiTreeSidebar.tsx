import React, { useState, useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BookOpen, ChevronDown, Layers, Search, X } from 'lucide-react';
import { WikiArticle } from '../../services/wikiService';
import { getWikiCategoryIcon } from './wikiCategories';

interface WikiTreeSidebarProps {
  articles: WikiArticle[];
  onSelectArticle?: () => void;
}

interface CategoryGroup {
  id: string;
  title: string;
  icon: React.ElementType;
  articles: WikiArticle[];
}

export default function WikiTreeSidebar({
  articles,
  onSelectArticle,
}: Readonly<WikiTreeSidebarProps>) {
  const { slug } = useParams();
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});

  const toggleCategory = (categoryId: string) => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [categoryId]: !prev[categoryId],
    }));
  };

  // Group articles by category
  const categories: CategoryGroup[] = useMemo(() => {
    const groups: Record<string, WikiArticle[]> = {};

    articles.forEach((art) => {
      const cat = art.category || 'otros';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(art);
    });

    const categoryDefs = [
      { id: 'bosses', title: t('wiki.tree.bosses', 'Jefes Supremos & Bosses') },
      { id: 'mobs_hostiles', title: t('wiki.tree.hostiles', 'Mobs Hostiles Míticos') },
      { id: 'mobs_pacificos', title: t('wiki.tree.critters', 'Fauna & Mascotas') },
      { id: 'guias_generales', title: t('wiki.tree.guides', 'Guías & Comandos') },
    ];

    const result: CategoryGroup[] = [];

    categoryDefs.forEach((def) => {
      let catArticles: WikiArticle[] = [];
      if (def.id === 'guias_generales') {
        catArticles = articles.filter(
          (a) =>
            a.category === 'guias_generales' ||
            a.category === 'comandos' ||
            a.category === 'guias_items',
        );
      } else {
        catArticles = groups[def.id] || [];
      }

      if (catArticles.length > 0) {
        result.push({
          id: def.id,
          title: def.title,
          icon: getWikiCategoryIcon(def.id),
          articles: catArticles,
        });
      }
    });

    // Catch any remaining categories
    Object.keys(groups).forEach((catKey) => {
      if (
        catKey !== 'bosses' &&
        catKey !== 'mobs_hostiles' &&
        catKey !== 'mobs_pacificos' &&
        catKey !== 'guias_generales' &&
        catKey !== 'comandos' &&
        catKey !== 'guias_items'
      ) {
        result.push({
          id: catKey,
          title: catKey.replaceAll('_', ' ').toUpperCase(),
          icon: Layers,
          articles: groups[catKey],
        });
      }
    });

    return result;
  }, [articles, t]);

  // Filter by search term
  const filteredCategories = useMemo(() => {
    if (!searchTerm.trim()) return categories;

    const term = searchTerm.toLowerCase();
    return categories
      .map((group) => {
        const matchedArticles = group.articles.filter(
          (a) =>
            a.title.toLowerCase().includes(term) ||
            (a.boss_mod_name ?? '').toLowerCase().includes(term) ||
            (a.content ?? '').toLowerCase().includes(term),
        );
        return {
          ...group,
          articles: matchedArticles,
        };
      })
      .filter((group) => group.articles.length > 0);
  }, [categories, searchTerm]);

  return (
    <aside
      aria-label={t('wiki.tree.aria_label', 'Navegación del compendio Wiki')}
      className="lg:order-0 order-last w-full min-w-0"
    >
      <Link
        to="/wiki"
        className="focus-visible:outline-(--accent) flex min-h-11 items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <BookOpen size={20} aria-hidden="true" className="text-(--accent) shrink-0" />
        <span>
          <span className="text-(--accent) block text-xs font-semibold uppercase tracking-wider">
            {t('wiki.tree.title', 'Compendio Wiki')}
          </span>
          <span className="mt-0.5 block text-[13px] tabular-nums text-gray-300">
            {articles.length} {t('wiki.tree.total', 'Entidades & Guías')}
          </span>
        </span>
      </Link>

      <div className="relative mt-6">
        <Search
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-300"
        />
        <input
          type="text"
          aria-label={t('wiki.tree.filter_label', 'Filtrar compendio Wiki')}
          placeholder={t('wiki.tree.filter_placeholder', 'Filtrar compendio...')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="bg-(--surface-medium) focus:border-(--accent) focus-visible:outline-(--accent) min-h-12 w-full rounded-lg border border-white/35 px-11 py-3 text-sm text-white transition-colors placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            aria-label={t('wiki.tree.clear_filter', 'Limpiar filtro')}
            className="focus-visible:outline-(--accent) absolute right-1 top-1/2 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-gray-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1"
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mt-7 space-y-8">
        {filteredCategories.length === 0 ? (
          <output aria-live="polite" className="block py-6 text-sm text-gray-300">
            {t('wiki.tree.empty', 'No hay artículos coincidentes')}
          </output>
        ) : (
          filteredCategories.map((group) => {
            const Icon = group.icon;
            const isCollapsed = !!collapsedCategories[group.id] && !searchTerm;

            return (
              <div key={group.id}>
                <button
                  type="button"
                  onClick={() => toggleCategory(group.id)}
                  aria-expanded={!isCollapsed}
                  aria-controls={`wiki-category-${group.id}`}
                  className="focus-visible:outline-(--accent) flex min-h-11 w-full cursor-pointer items-center gap-2.5 border-b border-white/10 px-3.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2"
                >
                  <Icon size={14} aria-hidden="true" className="text-(--accent) shrink-0" />
                  <span className="min-w-0 flex-1 text-xs font-semibold uppercase tracking-wider text-white">
                    {group.title}
                  </span>
                  <span className="text-(--accent) text-[13px] tabular-nums">
                    {group.articles.length}
                  </span>
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className={`shrink-0 text-gray-300 transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                  />
                </button>

                {!isCollapsed && (
                  <ul id={`wiki-category-${group.id}`} className="mt-3 space-y-1">
                    {group.articles.map((art) => {
                      const isActive = slug === art.slug;
                      return (
                        <li key={art.id}>
                          <Link
                            to={`/wiki/${art.slug}`}
                            onClick={onSelectArticle}
                            aria-current={isActive ? 'page' : undefined}
                            className={`focus-visible:outline-(--accent) flex min-h-11 items-center justify-between gap-4 rounded-xl px-3.5 py-2.5 text-[13px]/snug transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 ${
                              isActive
                                ? 'bg-(--accent)/18 text-(--accent) font-semibold'
                                : 'text-gray-200 hover:bg-white/5 hover:text-white'
                            }`}
                          >
                            <span className="min-w-0">{art.title}</span>
                            {art.model_3d_url && (
                              <span className="shrink-0 text-xs text-gray-300">3D</span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })
        )}
      </div>

      <Link
        to="/wiki"
        className={`focus-visible:outline-(--accent) mt-8 flex min-h-10 items-center border-l-2 px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
          slug
            ? 'hover:text-(--accent) border-transparent text-white'
            : 'border-(--accent) text-(--accent)'
        }`}
      >
        {t('wiki.tree.portal', 'Portal Principal de la Wiki')}
      </Link>
    </aside>
  );
}

import React from 'react';
import type { TranslateFn } from './rulesData';
import { CategoryIcon } from './CategoryIcon';

export interface RulesFilterBarProps {
  categories: string[];
  activeFilter: string | null;
  onSelectCategory: (category: string | null) => void;
  allLabel: string;
  t: TranslateFn;
}

export const RulesFilterBar: React.FC<Readonly<RulesFilterBarProps>> = ({
  categories,
  activeFilter,
  onSelectCategory,
  allLabel,
  t,
}) => {
  return (
    <div
      role="group"
      aria-label={t('rules.filter_label', 'Filtrar normas por categoría')}
      className="flex flex-wrap items-center gap-2.5"
    >
      <button
        type="button"
        aria-pressed={activeFilter === null}
        onClick={() => onSelectCategory(null)}
        className={`focus-visible:outline-(--accent) inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96] sm:min-h-10 ${
          activeFilter === null
            ? 'bg-(--accent) border-(--accent) text-black'
            : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white'
        }`}
      >
        {allLabel}
      </button>

      {categories.map((cat) => {
        const isActive = activeFilter === cat;

        return (
          <button
            type="button"
            key={cat}
            aria-pressed={isActive}
            onClick={() => onSelectCategory(cat)}
            className={`focus-visible:outline-(--accent) inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96] sm:min-h-10 ${
              isActive
                ? 'bg-(--accent) border-(--accent) text-black'
                : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white'
            }`}
          >
            <span aria-hidden="true">
              <CategoryIcon category={cat} size={14} />
            </span>
            <span>{t(`rules.categories.${cat.toLowerCase()}`, cat)}</span>
          </button>
        );
      })}
    </div>
  );
};

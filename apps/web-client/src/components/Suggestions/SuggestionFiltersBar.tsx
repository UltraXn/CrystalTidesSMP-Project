import { useTranslation } from 'react-i18next';
import type { SuggestionTypeFilter } from './types';

interface SuggestionFiltersBarProps {
  activeFilter: SuggestionTypeFilter;
  onFilterChange: (filter: SuggestionTypeFilter) => void;
}

const FILTER_OPTIONS: { id: SuggestionTypeFilter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'General', label: 'General' },
  { id: 'Bug', label: 'Bug' },
  { id: 'Mod', label: 'Mod' },
  { id: 'Complaint', label: 'Queja' },
  { id: 'Poll', label: 'Encuesta' },
];

export default function SuggestionFiltersBar({
  activeFilter,
  onFilterChange,
}: Readonly<SuggestionFiltersBarProps>) {
  const { t } = useTranslation();

  return (
    <div
      role="group"
      aria-label={t('suggestions.filter_label', 'Filtrar sugerencias por tipo')}
      className="flex flex-wrap items-center gap-2"
    >
      {FILTER_OPTIONS.map((filter) => {
        const isActive = activeFilter === filter.id;
        const btnClass = isActive
          ? 'border-white bg-white text-black font-black shadow-md'
          : 'border-white/15 bg-white/5 text-slate-300 hover:text-white hover:bg-white/15';

        return (
          <button
            key={filter.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onFilterChange(filter.id)}
            className={`inline-flex min-h-11 cursor-pointer items-center rounded-xl border px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition-colors active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) sm:min-h-10 ${btnClass}`}
          >
            {t(`suggestions.filters.${filter.id.toLowerCase()}`, filter.label)}
          </button>
        );
      })}
    </div>
  );
}

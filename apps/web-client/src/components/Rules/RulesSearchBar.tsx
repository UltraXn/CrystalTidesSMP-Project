import React from 'react';
import { Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface RulesSearchBarProps {
  searchTerm: string;
  resultCount: number;
  onSearchChange: (value: string) => void;
  onClear: () => void;
  placeholderText: string;
}

export const RulesSearchBar: React.FC<Readonly<RulesSearchBarProps>> = ({
  searchTerm,
  resultCount,
  onSearchChange,
  onClear,
  placeholderText,
}) => {
  const { t } = useTranslation();

  return (
    <div className="bg-(--surface-medium) focus-within:border-(--accent) min-h-15 border-white/12 flex w-full items-center gap-4 rounded-2xl border pl-5 pr-2 transition-colors hover:border-white/25">
      <Search aria-hidden="true" className="size-5 shrink-0 text-gray-300" />
      <input
        aria-label={t('rules.search_label', 'Buscar normativas del servidor')}
        type="search"
        placeholder={placeholderText}
        value={searchTerm}
        onChange={(e) => onSearchChange(e.target.value)}
        className="min-w-0 flex-1 self-stretch bg-transparent text-base text-white placeholder:text-gray-400 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      <output className="shrink-0 pr-3 text-sm tabular-nums text-gray-300">
        {t('rules.results', { count: resultCount })}
      </output>
      {searchTerm && (
        <button
          aria-label={t('rules.clear_search', 'Limpiar búsqueda')}
          type="button"
          onClick={onClear}
          className="focus-visible:outline-(--accent) flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-gray-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2"
        >
          <X aria-hidden="true" className="size-4.5" />
        </button>
      )}
    </div>
  );
};

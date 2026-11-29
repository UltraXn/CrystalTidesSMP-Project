import React from 'react';
import { Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface RulesSearchBarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onClear: () => void;
  placeholderText: string;
}

export const RulesSearchBar: React.FC<Readonly<RulesSearchBarProps>> = ({
  searchTerm,
  onSearchChange,
  onClear,
  placeholderText,
}) => {
  const { t } = useTranslation();

  return (
    <div className="group relative mx-auto w-full max-w-2xl">
      <Search
        className="group-focus-within:text-(--accent) absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 transition-colors"
        size={20}
      />
      <input
        aria-label={t('rules.search_label', 'Buscar normativas del servidor')}
        type="search"
        placeholder={placeholderText}
        value={searchTerm}
        onChange={(e) => onSearchChange(e.target.value)}
        className="pl-13 focus:border-(--accent) w-full rounded-2xl border border-white/20 bg-black/60 py-4 pr-12 text-base text-white shadow-2xl backdrop-blur-xl transition-colors placeholder:text-slate-400 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
      />
      {searchTerm && (
        <button
          aria-label={t('rules.clear_search', 'Limpiar búsqueda')}
          type="button"
          onClick={onClear}
          className="absolute right-3 top-1/2 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

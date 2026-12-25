import { Plus, X, Box, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WIKI_CATEGORIES } from '../../../services/wikiService';

interface ActiveFilterProps {
  label: string;
  removeLabel: string;
  onRemove: () => void;
}

function ActiveFilter({ label, removeLabel, onRemove }: Readonly<ActiveFilterProps>) {
  return (
    <span className="wiki-active-filter">
      {label}
      <button type="button" aria-label={removeLabel} onClick={onRemove}>
        <X size={14} aria-hidden="true" />
      </button>
    </span>
  );
}

interface WikiFiltersBarProps {
  availableMods: string[];
  selectedMod: string;
  setSelectedMod: (mod: string) => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  has3dOnly: boolean;
  setHas3dOnly: (val: boolean) => void;
  isFiltered: boolean;
  resetFilters: () => void;
  filteredCount: number;
  totalCount: number;
}

export function WikiFiltersBar({
  availableMods,
  selectedMod,
  setSelectedMod,
  selectedCategory,
  setSelectedCategory,
  has3dOnly,
  setHas3dOnly,
  isFiltered,
  resetFilters,
  filteredCount,
  totalCount,
}: Readonly<WikiFiltersBarProps>) {
  const { t } = useTranslation();

  const handleAddNewMod = () => {
    const newMod = prompt(
      t('admin.wiki.add_mod_prompt', 'Nombre del mod (ej. Twilight Forest, Alex\'s Mobs, Create):'),
    );
    if (newMod?.trim()) {
      const modName = newMod.trim();
      const saved = JSON.parse(localStorage.getItem('crystaltides_custom_mods') ?? '[]');
      if (!saved.includes(modName)) {
        const updated = [...saved, modName];
        localStorage.setItem('crystaltides_custom_mods', JSON.stringify(updated));
      }
      setSelectedMod(modName);
    }
  };

  return (
    <>
      <div className="wiki-filters">
        <select
          aria-label={t('admin.wiki.filter_mod', 'Filtrar por mod')}
          className="admin-select-premium"
          value={selectedMod}
          onChange={(e) => setSelectedMod(e.target.value)}
        >
          <option value="all">
            {t('admin.wiki.all_mods', 'Todos los mods')} ({availableMods.length})
          </option>
          {availableMods.map((modName) => (
            <option key={modName} value={modName}>
              {modName}
            </option>
          ))}
        </select>

        <select
          aria-label={t('admin.wiki.filter_category', 'Filtrar por categoría')}
          className="admin-select-premium"
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
        >
          <option value="all">{t('admin.wiki.all_categories', 'Todas las Categorías')}</option>
          {WIKI_CATEGORIES.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {t(`admin.wiki.category_names.${cat.id}`, cat.name)}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="admin-chip"
          aria-pressed={has3dOnly}
          onClick={() => setHas3dOnly(!has3dOnly)}
        >
          <Box size={16} aria-hidden="true" /> {t('admin.wiki.only_3d', 'Solo Renders 3D')}
        </button>

        <button
          type="button"
          className="admin-chip"
          onClick={handleAddNewMod}
          title={t('admin.wiki.add_mod_title', 'Agregar un nuevo filtro de Mod al servidor')}
        >
          <Plus size={16} aria-hidden="true" /> {t('admin.wiki.add_mod_btn', 'Añadir mod')}
        </button>

        {isFiltered && (
          <button
            type="button"
            className="admin-chip tabular-nums"
            onClick={resetFilters}
            title={t('admin.wiki.clear_filters_title', 'Limpiar todos los filtros')}
          >
            <RotateCcw size={16} aria-hidden="true" /> {t('admin.wiki.clear_filters', 'Limpiar')} (
            {filteredCount}/{totalCount})
          </button>
        )}
      </div>

      {isFiltered && (
        <div className="wiki-active-filters">
          {selectedMod !== 'all' && (
            <ActiveFilter
              label={selectedMod}
              removeLabel={t('admin.wiki.remove_mod_filter', `Quitar filtro mod: ${selectedMod}`)}
              onRemove={() => setSelectedMod('all')}
            />
          )}
          {selectedCategory !== 'all' && (
            <ActiveFilter
              label={t(
                `admin.wiki.category_names.${selectedCategory}`,
                WIKI_CATEGORIES.find((c) => c.id === selectedCategory)?.name ?? selectedCategory,
              )}
              removeLabel={t('admin.wiki.remove_category_filter', 'Quitar filtro de categoría')}
              onRemove={() => setSelectedCategory('all')}
            />
          )}
          {has3dOnly && (
            <ActiveFilter
              label={t('admin.wiki.only_3d_badge', 'Solo 3D')}
              removeLabel={t('admin.wiki.remove_3d_filter', 'Quitar filtro Solo 3D')}
              onRemove={() => setHas3dOnly(false)}
            />
          )}
        </div>
      )}
    </>
  );
}

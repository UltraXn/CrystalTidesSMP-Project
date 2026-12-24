import { Lightbulb, Bug, Box, AlertTriangle, BarChart3, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface SuggestionsFiltersProps {
  filterType: string;
  setFilterType: (type: string) => void;
  filterStatus: string;
  setFilterStatus: (status: string) => void;
}

interface FilterOption {
  value: string;
  labelKey: string;
  icon?: LucideIcon;
}

const TYPE_OPTIONS: FilterOption[] = [
  { value: 'All', labelKey: 'admin.suggestions.filter_all' },
  { value: 'General', labelKey: 'admin.suggestions.types.general', icon: Lightbulb },
  { value: 'Bug', labelKey: 'admin.suggestions.types.bug', icon: Bug },
  { value: 'Mod', labelKey: 'admin.suggestions.types.mod', icon: Box },
  { value: 'Complaint', labelKey: 'admin.suggestions.types.complaint', icon: AlertTriangle },
  { value: 'Poll', labelKey: 'admin.suggestions.types.poll', icon: BarChart3 },
];

const STATUS_OPTIONS: FilterOption[] = [
  { value: 'All', labelKey: 'admin.suggestions.status.all' },
  { value: 'pending', labelKey: 'admin.suggestions.status.pending' },
  { value: 'approved', labelKey: 'admin.suggestions.status.approved' },
  { value: 'rejected', labelKey: 'admin.suggestions.status.rejected' },
];

interface FilterGroupProps {
  label: string;
  options: FilterOption[];
  selected: string;
  onSelect: (value: string) => void;
}

function FilterGroup({ label, options, selected, onSelect }: Readonly<FilterGroupProps>) {
  const { t } = useTranslation();

  return (
    <fieldset className="suggestions-filter-group">
      <legend>{label}</legend>
      <div>
        {options.map(({ value, labelKey, icon: Icon }) => (
          <button
            key={value}
            type="button"
            aria-pressed={selected === value}
            onClick={() => onSelect(value)}
            className="admin-chip"
          >
            {Icon && <Icon size={14} aria-hidden="true" />}
            {t(labelKey)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function SuggestionsFilters({
  filterType,
  setFilterType,
  filterStatus,
  setFilterStatus,
}: Readonly<SuggestionsFiltersProps>) {
  const { t } = useTranslation();

  return (
    <div className="suggestions-filters">
      <p className="admin-section-intro">
        {t('admin.suggestions.subtitle', 'Gestione el feedback de la comunidad')}
      </p>
      <FilterGroup
        label={t('admin.suggestions.filter_by_type', 'Tipo:')}
        options={TYPE_OPTIONS}
        selected={filterType}
        onSelect={setFilterType}
      />
      <FilterGroup
        label={t('admin.suggestions.filter_by_status', 'Estado:')}
        options={STATUS_OPTIONS}
        selected={filterStatus}
        onSelect={setFilterStatus}
      />
    </div>
  );
}

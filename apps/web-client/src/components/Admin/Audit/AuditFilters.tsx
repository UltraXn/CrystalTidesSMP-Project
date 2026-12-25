import { Globe, Gamepad2, Shield } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface AuditFiltersProps {
  filterSource: string;
  onFilterChange: (source: string) => void;
  totalCount: number;
  currentCount: number;
}

export function AuditFilters({
  filterSource,
  onFilterChange,
  totalCount,
  currentCount,
}: Readonly<AuditFiltersProps>) {
  const { t } = useTranslation();

  return (
    <div className="audit-filters-bar">
      <fieldset
        className="filter-group"
        aria-label={t('admin.audit.filter_by_source', 'Filtrar por origen')}
        style={{ border: 'none', margin: 0, padding: 0 }}
      >
        <button
          type="button"
          aria-pressed={filterSource === 'all'}
          className="admin-chip"
          onClick={() => onFilterChange('all')}
        >
          {t('admin.audit.source_all')}
        </button>
        <button
          type="button"
          aria-pressed={filterSource === 'web'}
          className="admin-chip"
          onClick={() => onFilterChange('web')}
        >
          <Globe size={14} aria-hidden="true" /> {t('admin.audit.source_web')}
        </button>
        <button
          type="button"
          aria-pressed={filterSource === 'game'}
          className="admin-chip"
          onClick={() => onFilterChange('game')}
        >
          <Gamepad2 size={14} aria-hidden="true" /> {t('admin.audit.source_game')}
        </button>
        <button
          type="button"
          aria-pressed={filterSource === 'security-auditor'}
          className="admin-chip"
          onClick={() => onFilterChange('security-auditor')}
        >
          <Shield size={14} aria-hidden="true" /> {t('admin.audit.source_security-auditor')}
        </button>
      </fieldset>

      <output className="pagination-summary" aria-live="polite">
        {t('admin.audit.showing', { count: currentCount, total: totalCount })}
      </output>
    </div>
  );
}

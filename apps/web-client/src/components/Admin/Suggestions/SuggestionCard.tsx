import { useTranslation } from 'react-i18next';
import { Check, X, Trash2 } from 'lucide-react';
import { formatDate } from '../../../utils/date';
import { Suggestion, getTypeColor, getStatusColor, getTypeIcon } from './types';

interface SuggestionCardProps {
  suggestion: Suggestion;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onUpdateStatus: (id: number, status: string) => void;
  onDelete: (id: number) => void;
}

export default function SuggestionCard({
  suggestion: s,
  isExpanded,
  onToggleExpand,
  onUpdateStatus,
  onDelete,
}: Readonly<SuggestionCardProps>) {
  const { t } = useTranslation();
  const typeStyle = getTypeColor(s.type);
  const statusStyle = getStatusColor(s.status ?? 'pending');

  return (
    <div
      className="admin-card-hover suggestion-card"
      style={{
        background: '#111316',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: '18px',
        padding: '1rem',
        display: 'flex',
        alignItems: 'center',
        gap: '20px',
      }}
    >
      {/* 1. User Info Section */}
      <div
        className="suggestion-user"
        style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: '200px' }}
      >
        <img
          src={`https://mc-heads.net/avatar/${s.nickname}/64`}
          alt={s.nickname}
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '8px',
            border: '1px solid rgba(255,255,255,0.12)',
            background: '#1a1a1a',
          }}
        />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <h4 style={{ margin: 0, color: '#fff', fontSize: '0.95rem', fontWeight: 600 }}>
            {s.nickname}
          </h4>
          <span
            className="tabular-nums"
            style={{ fontSize: '0.75rem', color: '#cbd5e1' }}
          >
            {formatDate(s.created_at, {
              month: 'short',
              day: 'numeric',
            })}
          </span>
        </div>
      </div>

      {/* 2. Type Badge */}
      <div
        className="suggestion-type"
        style={{ width: '140px', display: 'flex', justifyContent: 'center' }}
      >
        <div
          style={{
            padding: '4px 10px',
            borderRadius: '20px',
            background: typeStyle.bg,
            color: typeStyle.text,
            border: `1px solid ${typeStyle.border}`,
            fontSize: '0.75rem',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            whiteSpace: 'nowrap',
          }}
        >
          {getTypeIcon(s.type)} {t(`admin.suggestions.types.${s.type.toLowerCase()}`, s.type)}
        </div>
      </div>

      {/* 3. Message Content (Flexible) */}
      <div
        className="suggestion-content"
        style={{
          flex: 1,
          padding: '0 1rem',
          borderLeft: '1px solid rgba(255,255,255,0.05)',
          borderRight: '1px solid rgba(255,255,255,0.05)',
        }}
      >
        <div
          style={{
            color: '#e2e8f0',
            fontSize: '0.9rem',
            lineHeight: '1.5',
            maxHeight: isExpanded ? 'none' : '42px', // Approx 2 lines
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            display: '-webkit-box',
            WebkitLineClamp: isExpanded ? undefined : 2,
            WebkitBoxOrient: 'vertical',
          }}
        >
          {s.message}
        </div>
        {s.message.length > 100 && (
          <button
            type="button"
            onClick={onToggleExpand}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: 'var(--accent)',
              fontSize: '0.75rem',
              cursor: 'pointer',
              marginTop: '4px',
              fontWeight: '600',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            {isExpanded
              ? t('admin.suggestions.show_less', 'Ver menos')
              : t('admin.suggestions.read_more', 'Leer más')}
          </button>
        )}
      </div>

      {/* 4. Status Badge */}
      <div
        className="suggestion-status"
        style={{ width: '100px', display: 'flex', justifyContent: 'center' }}
      >
        <span
          style={{
            fontSize: '0.75rem',
            padding: '4px 8px',
            borderRadius: '20px',
            background: statusStyle.bg,
            color: statusStyle.text,
            border: `1px solid ${statusStyle.border}`,
            fontWeight: 600,
          }}
        >
          {t(`admin.suggestions.status.${s.status ?? 'pending'}`)}
        </span>
      </div>

      {/* 5. Actions */}
      <div
        className="suggestion-actions"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          minWidth: '160px',
          justifyContent: 'flex-end',
        }}
      >
        {s.status !== 'approved' && s.status !== 'implemented' && (
          <button
            aria-label={`${t('admin.actions.approve', 'Aprobar')} ${t('admin.suggestions.item_label', 'sugerencia de')} ${s.nickname || t('admin.suggestions.unknown_user', 'usuario')}`}
            type="button"
            className="admin-icon-btn"
            title={t('admin.actions.approve', 'Aprobar')}
            onClick={() => onUpdateStatus(s.id, 'approved')}
          >
            <Check size={16} aria-hidden="true" />
          </button>
        )}
        {s.status !== 'rejected' && (
          <button
            aria-label={`${t('admin.actions.reject', 'Rechazar')} ${t('admin.suggestions.item_label', 'sugerencia de')} ${s.nickname || t('admin.suggestions.unknown_user', 'usuario')}`}
            type="button"
            className="admin-icon-btn"
            title={t('admin.actions.reject', 'Rechazar')}
            onClick={() => onUpdateStatus(s.id, 'rejected')}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          aria-label={`${t('admin.actions.delete', 'Eliminar')} ${t('admin.suggestions.item_label', 'sugerencia de')} ${s.nickname || t('admin.suggestions.unknown_user', 'usuario')}`}
          onClick={() => onDelete(s.id)}
          className="admin-icon-btn delete"
          title={t('admin.actions.delete', 'Eliminar')}
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

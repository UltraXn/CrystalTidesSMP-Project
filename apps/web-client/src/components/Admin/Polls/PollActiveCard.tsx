import { BarChart3, Square, Edit2, Trash2, BarChart2, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Poll } from './types';

interface PollActiveCardProps {
  poll: Poll | null;
  onEdit: (poll: Poll) => void;
  onDelete: (id: number) => void;
  onClose: (id: number) => void;
  onCreate?: () => void;
}

export default function PollActiveCard({
  poll,
  onEdit,
  onDelete,
  onClose,
  onCreate,
}: Readonly<PollActiveCardProps>) {
  const { t } = useTranslation();

  if (!poll) {
    return (
      <div className="poll-empty-state">
        <div className="poll-empty-icon-wrapper">
          <BarChart3 size={48} />
        </div>
        <div>
          <h3
            style={{
              fontSize: '1.25rem',
              fontWeight: '700',
              color: '#fff',
              marginBottom: '0.5rem',
            }}
          >
            {t('admin.polls.no_active')}
          </h3>
          <p
            style={{
              color: 'rgba(255,255,255,0.74)',
              maxWidth: '400px',
              margin: '0 auto 1.5rem',
              lineHeight: '1.6',
              textWrap: 'pretty',
            }}
          >
            {t(
              'admin.polls.no_active_desc',
              'No hay encuestas activas en este momento. ¡Crea una para interactuar con la comunidad!',
            )}
          </p>
          {onCreate && (
            <button type="button" onClick={onCreate} className="btn-primary">
              <Plus size={18} aria-hidden="true" /> {t('admin.polls.create_now_btn')}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="poll-active-card">
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '1rem',
            marginBottom: '1.25rem',
          }}
        >
          <div>
            <div className="poll-active-badge">
              <div className="status-dot-pulse"></div>
              {t('admin.polls.active_title')}
            </div>
            <h2 className="poll-h2">{poll.title}</h2>
            <div
              style={{
                fontSize: '0.9375rem',
                color: 'rgba(255,255,255,0.74)',
              }}
            >
              {t('admin.polls.ends_in', 'Finaliza en')}:{' '}
              <span style={{ color: '#fff', fontWeight: 600 }} className="tabular-nums">
                {poll.closesIn}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              type="button"
              onClick={() => onEdit(poll)}
              className="poll-btn-action"
              title={t('admin.polls.edit_btn')}
              aria-label={t('admin.polls.edit_btn')}
            >
              <Edit2 size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(poll.id)}
              className="poll-btn-action delete"
              title={t('admin.polls.delete_tooltip')}
              aria-label={t('admin.polls.delete_tooltip')}
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <p className="poll-question">{poll.question}</p>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
            marginBottom: '1.5rem',
          }}
        >
          {poll.options &&
            Array.isArray(poll.options) &&
            poll.options.map((opt) => (
              <div key={opt.id ?? opt.label} className="poll-option-bar">
                <div className="poll-option-fill" style={{ width: `${opt.percent ?? 0}%` }}></div>

                <div className="poll-option-content">
                  <span className="poll-option-label">{opt.label}</span>
                  <div className="poll-option-stats">
                    <span className="poll-votes-count tabular-nums">
                      {opt.votes} {t('admin.polls.votes')}
                    </span>
                    <span className="poll-percent tabular-nums">{opt.percent}%</span>
                  </div>
                </div>
              </div>
            ))}
        </div>

        <div className="poll-active-footer">
          <div className="poll-total-votes tabular-nums">
            <BarChart2 size={20} aria-hidden="true" />
            {t('admin.polls.total_votes', { count: poll.totalVotes })}
          </div>
          <button type="button" onClick={() => onClose(poll.id)} className="poll-btn-close">
            <Square size={14} fill="currentColor" aria-hidden="true" /> {t('admin.polls.close_btn')}
          </button>
        </div>
      </div>
    </div>
  );
}

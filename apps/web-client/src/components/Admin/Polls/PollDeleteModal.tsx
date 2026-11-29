import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAdminDialog } from '../useAdminDialog';

interface PollDeleteModalProps {
  onConfirm: () => void;
  onCancel: () => void;
}

export default function PollDeleteModal({ onConfirm, onCancel }: Readonly<PollDeleteModalProps>) {
  const { t } = useTranslation();
  const { dialogRef } = useAdminDialog({ isOpen: true, onClose: onCancel });

  return (
    <dialog
      ref={dialogRef}
      open
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="poll-delete-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="sync-modal-overlay"
      style={{
        margin: 0,
        width: '100%',
        height: '100dvh',
        maxWidth: 'none',
        maxHeight: 'none',
        border: 'none',
      }}
    >
      <div
        className="sync-modal-content"
        style={{ maxWidth: '450px', textAlign: 'center', padding: '3rem' }}
      >
        <div
          className="modal-accent-line"
          style={{ background: 'linear-gradient(90deg, transparent, #ef4444, transparent)' }}
        ></div>
        <div
          style={{
            width: '80px',
            height: '80px',
            background: 'rgba(239, 68, 68, 0.12)',
            color: '#f87171',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 2rem auto',
            fontSize: '2rem',
          }}
        >
          <Trash2 aria-hidden="true" />
        </div>
        <h3
          id="poll-delete-modal-title"
          style={{ marginBottom: '1rem', color: '#fff', fontSize: '1.75rem', fontWeight: '900' }}
        >
          {t('admin.polls.delete_confirm_title', '¿Eliminar Encuesta?')}
        </h3>
        <p
          style={{
            marginBottom: '2.5rem',
            color: 'rgba(255,255,255,0.76)',
            fontSize: '1rem',
            lineHeight: '1.6',
            fontWeight: '500',
            textWrap: 'pretty',
          }}
        >
          {t(
            'admin.polls.delete_confirm_desc',
            'Esta acción no se puede deshacer y todos los votos acumulados se perderán permanentemente.',
          )}
        </p>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={onCancel}
            className="modal-btn-secondary"
            style={{ flex: 1 }}
          >
            {t('admin.polls.form_extras.cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="modal-btn-primary"
            style={{
              background: '#b91c1c',
              color: '#fff',
              flex: 1,
              boxShadow: '0 10px 30px rgba(185, 28, 28, 0.3)',
            }}
          >
            {t('admin.polls.delete_btn', 'Eliminar')}
          </button>
        </div>
      </div>
    </dialog>
  );
}

import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { useAdminDialog } from '../useAdminDialog';

interface SuggestionDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function SuggestionDeleteModal({
  isOpen,
  onClose,
  onConfirm,
}: Readonly<SuggestionDeleteModalProps>) {
  const { t } = useTranslation();
  const { dialogRef } = useAdminDialog({ isOpen, onClose });

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      open
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="suggestion-delete-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="modal-overlay"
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
        className="admin-card modal-content"
        style={{ maxWidth: '400px', width: '90%', textAlign: 'center', padding: '2rem' }}
      >
        <div
          style={{
            width: '60px',
            height: '60px',
            background: 'rgba(239, 68, 68, 0.12)',
            color: '#f87171',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.5rem auto',
            fontSize: '1.5rem',
          }}
        >
          <Trash2 size={24} aria-hidden="true" />
        </div>
        <h3 id="suggestion-delete-modal-title" style={{ marginBottom: '0.5rem', color: '#fff' }}>
          {t('admin.suggestions.delete_modal.title')}
        </h3>
        <p
          style={{
            marginBottom: '2rem',
            color: '#cbd5e1',
            fontSize: '0.9rem',
            lineHeight: '1.5',
            textWrap: 'pretty',
          }}
        >
          {t('admin.suggestions.delete_modal.desc')}
        </p>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary"
            style={{ flex: 1, minHeight: '44px' }}
          >
            {t('admin.suggestions.delete_modal.cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="btn-primary"
            style={{
              background: '#b91c1c',
              borderColor: '#b91c1c',
              color: '#fff',
              flex: 1,
              minHeight: '44px',
            }}
          >
            {t('admin.suggestions.delete_modal.confirm')}
          </button>
        </div>
      </div>
    </dialog>
  );
}

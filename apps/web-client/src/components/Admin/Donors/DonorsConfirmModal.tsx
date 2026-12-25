import { Trash2, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAdminDialog } from '../useAdminDialog';

interface ConfirmModalProps {
  isOpen: boolean;
  type: 'delete' | 'import' | null;
  onClose: () => void;
  onConfirm: () => void;
}

export default function DonorsConfirmModal({
  isOpen,
  type,
  onClose,
  onConfirm,
}: Readonly<ConfirmModalProps>) {
  const { t } = useTranslation();
  const { dialogRef } = useAdminDialog({ isOpen: isOpen && !!type, onClose });

  if (!isOpen || !type) return null;

  return (
    <dialog
      ref={dialogRef}
      open
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="donors-confirm-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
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
          style={{
            background:
              type === 'delete' ? 'linear-gradient(90deg, transparent, #ef4444, transparent)' : '',
          }}
        ></div>
        <div
          style={{
            width: '80px',
            height: '80px',
            background:
              type === 'delete'
                ? 'rgba(239, 68, 68, 0.12)'
                : 'color-mix(in oklab, var(--accent) 14%, transparent)',
            color: type === 'delete' ? '#f87171' : 'var(--accent)',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 2rem auto',
            fontSize: '2rem',
          }}
        >
          {type === 'delete' ? <Trash2 aria-hidden="true" /> : <AlertTriangle aria-hidden="true" />}
        </div>
        <h3
          id="donors-confirm-modal-title"
          style={{ marginBottom: '1rem', color: '#fff', fontSize: '1.75rem', fontWeight: '700' }}
        >
          {type === 'delete'
            ? t('admin.donors.delete_confirm.title')
            : t('admin.donors.import_confirm.title')}
        </h3>
        <p
          style={{
            marginBottom: '2.5rem',
            color: 'rgba(255,255,255,0.76)',
            fontSize: '1rem',
            lineHeight: '1.6',
            fontWeight: '500',
          }}
        >
          {type === 'delete'
            ? t('admin.donors.delete_confirm.msg')
            : t('admin.donors.import_confirm.msg')}
        </p>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={onClose}
            className="modal-btn-secondary"
            style={{ flex: 1 }}
          >
            {t('common.cancel', 'Cancelar')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="modal-btn-primary"
            style={{
              background: type === 'delete' ? '#b91c1c' : '',
              color: type === 'delete' ? '#fff' : '#000',
              flex: 1,
              boxShadow: type === 'delete' ? '0 10px 30px rgba(185, 28, 28, 0.3)' : '',
            }}
          >
            {type === 'delete'
              ? t('admin.donors.delete_confirm.btn')
              : t('admin.donors.import_confirm.btn')}
          </button>
        </div>
      </div>
    </dialog>
  );
}

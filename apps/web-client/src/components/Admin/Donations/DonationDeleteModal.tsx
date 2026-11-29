import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAdminDialog } from '../useAdminDialog';

interface DonationDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  deleting?: boolean;
}

export default function DonationDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  deleting,
}: Readonly<DonationDeleteModalProps>) {
  const { t } = useTranslation();
  const { dialogRef } = useAdminDialog({ isOpen, onClose });

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      open
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="donation-delete-modal-title"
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
          style={{ background: 'linear-gradient(90deg, transparent, #ef4444, transparent)' }}
        ></div>
        <div
          style={{
            width: '80px',
            height: '80px',
            background: 'rgba(239, 68, 68, 0.1)',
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
          id="donation-delete-modal-title"
          style={{ marginBottom: '1rem', color: '#fff', fontSize: '1.75rem', fontWeight: '900' }}
        >
          {t('admin.donations.delete_confirm.title')}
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
          {t('admin.donations.delete_confirm.msg')}
        </p>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={onClose}
            className="modal-btn-secondary"
            style={{ flex: 1 }}
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="modal-btn-primary"
            disabled={deleting}
            style={{
              background: '#b91c1c',
              color: '#fff',
              flex: 1,
              boxShadow: '0 10px 30px rgba(185, 28, 28, 0.3)',
            }}
          >
            {deleting ? t('common.deleting') : t('admin.donations.delete_confirm.btn')}
          </button>
        </div>
      </div>
    </dialog>
  );
}

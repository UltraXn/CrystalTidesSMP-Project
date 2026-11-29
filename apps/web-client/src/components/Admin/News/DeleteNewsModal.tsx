import React from 'react';
import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAdminDialog } from '../useAdminDialog';

interface DeleteNewsModalProps {
  isOpen: boolean;
  isPending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const DeleteNewsModal: React.FC<DeleteNewsModalProps> = ({
  isOpen,
  isPending,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const { dialogRef } = useAdminDialog({ isOpen, onClose });

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      open
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="delete-news-modal-title"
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
        style={{ maxWidth: '450px', textAlign: 'center', padding: '3.5rem' }}
      >
        <div
          className="modal-accent-line"
          style={{ background: 'linear-gradient(90deg, transparent, #ef4444, transparent)' }}
        ></div>
        <div
          style={{
            width: '80px',
            height: '80px',
            borderRadius: '50%',
            background: 'rgba(239, 68, 68, 0.12)',
            color: '#f87171',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 2rem',
            fontSize: '2.5rem',
          }}
        >
          <TriangleAlert aria-hidden="true" />
        </div>
        <h3
          id="delete-news-modal-title"
          style={{
            margin: '0 0 1rem 0',
            fontSize: '1.75rem',
            fontWeight: '900',
            color: '#fff',
          }}
        >
          {t('admin.news.delete_modal.title')}
        </h3>
        <p
          style={{
            color: 'rgba(255,255,255,0.76)',
            marginBottom: '2.5rem',
            lineHeight: '1.6',
            fontSize: '1rem',
            textWrap: 'pretty',
          }}
        >
          {t('admin.news.delete_modal.desc')}
        </p>
        <div style={{ display: 'flex', gap: '1.25rem', justifyContent: 'center' }}>
          <button
            type="button"
            className="modal-btn-secondary"
            onClick={onClose}
            style={{ flex: 1, height: '54px' }}
          >
            {t('admin.news.delete_modal.cancel')}
          </button>
          <button
            type="button"
            className="modal-btn-primary"
            onClick={onConfirm}
            disabled={isPending}
            style={{
              flex: 1,
              background: '#b91c1c',
              color: '#fff',
              height: '54px',
              boxShadow: '0 10px 30px rgba(185, 28, 28, 0.3)',
            }}
          >
            {isPending ? t('common.deleting') : t('admin.news.delete_modal.confirm')}
          </button>
        </div>
      </div>
    </dialog>
  );
};

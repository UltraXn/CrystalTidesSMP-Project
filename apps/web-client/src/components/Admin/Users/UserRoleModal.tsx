import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { UserDefinition } from './types';
import { useAdminDialog } from '../useAdminDialog';

interface UserRoleModalProps {
  user: UserDefinition;
  newRole: string;
  onClose: () => void;
  onConfirm: () => void;
}

export default function UserRoleModal({
  user,
  newRole,
  onClose,
  onConfirm,
}: Readonly<UserRoleModalProps>) {
  const { t } = useTranslation();
  const { dialogRef } = useAdminDialog({ isOpen: true, onClose });

  return (
    <dialog
      ref={dialogRef}
      open
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="user-role-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="premium-modal-overlay"
      style={{ margin: 0, width: '100%', maxWidth: 'none', maxHeight: 'none', border: 'none' }}
    >
      <div className="premium-modal-content" style={{ maxWidth: '450px' }}>
        <div
          className="modal-accent-line"
          style={{
            background: 'linear-gradient(90deg, transparent, #ef4444, transparent)',
            boxShadow: '0 0 20px #ef4444',
          }}
        />

        <div style={{ padding: '3rem 2rem 2rem', textAlign: 'center' }}>
          <div
            style={{
              margin: '0 auto 1.5rem',
              width: '80px',
              height: '80px',
              background: 'rgba(239, 68, 68, 0.1)',
              color: '#f87171',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '2rem',
              boxShadow: '0 0 30px rgba(239, 68, 68, 0.2)',
            }}
          >
            <Check aria-hidden="true" />
          </div>

          <h3 id="user-role-modal-title" style={{ margin: '0 0 1rem 0', fontSize: '1.5rem', fontWeight: '900' }}>
            {t('admin.users.role_modal.title')}
          </h3>

          <p
            style={{
              color: 'rgba(255, 255, 255, 0.78)',
              marginBottom: '2rem',
              lineHeight: '1.6',
              fontSize: '0.95rem',
            }}
          >
            {t('admin.users.role_modal.desc')}
            <br />
            <strong style={{ color: '#fff', fontSize: '1.1rem' }}>
              {user.username ?? user.email}
            </strong>
            <br />
            {t('admin.users.role_modal.to')}{' '}
            <span
              className="status-chip"
              style={{ background: '#fff', color: '#000', margin: '0 5px' }}
            >
              {newRole}
            </span>
          </p>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
            <button
              type="button"
              className="modal-btn-secondary"
              onClick={onClose}
              style={{ flex: 1, minHeight: '48px' }}
            >
              {t('admin.users.role_modal.cancel')}
            </button>
            <button
              type="button"
              className="modal-btn-primary"
              onClick={onConfirm}
              style={{
                flex: 1,
                minHeight: '48px',
                background: '#b91c1c',
                boxShadow: '0 10px 20px rgba(185, 28, 28, 0.28)',
                color: '#fff',
              }}
            >
              {t('admin.users.role_modal.confirm')}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

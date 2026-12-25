import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { UserDefinition } from './types';
import { getRoleInfo } from './userRoles';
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
        <div style={{ padding: '2rem', textAlign: 'center' }}>
          <div
            style={{
              margin: '0 auto 1.5rem',
              width: '56px',
              height: '56px',
              background: 'rgba(255, 255, 255, 0.08)',
              color: '#fff',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '2rem',
            }}
          >
            <Check aria-hidden="true" />
          </div>

          <h3 id="user-role-modal-title" style={{ margin: '0 0 1rem 0', fontSize: '1.5rem', fontWeight: '700' }}>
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
            <strong style={{ color: '#fff' }}>{t(getRoleInfo(newRole).labelKey)}</strong>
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
              style={{ flex: 1, minHeight: '48px' }}
            >
              {t('admin.users.role_modal.confirm')}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

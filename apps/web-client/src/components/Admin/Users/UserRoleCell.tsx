import { useTranslation } from 'react-i18next';
import { UserDefinition } from './types';
import { ROLE_INFO } from './userRoles';

const CELL_BORDER = '1px solid rgba(255,255,255,0.05)';

interface UserRoleCellProps {
  user: UserDefinition;
  /** Nobody changes their own role: the server refuses it too. */
  isSelf: boolean;
  onRoleChange: (userId: string, role: string) => void;
}

export function UserRoleCell({ user: u, isSelf, onRoleChange }: Readonly<UserRoleCellProps>) {
  const { t } = useTranslation();

  return (
    <td
      className="user-cell-actions"
      style={{
        border: CELL_BORDER,
        borderLeft: 'none',
        borderRadius: '0 16px 16px 0',
        paddingRight: '1.25rem',
      }}
    >
      <div style={{ position: 'relative' }}>
        <select
          aria-label={t('admin.users.select_role', `Rol para ${u.username ?? 'usuario'}`, {
            name: u.username ?? t('account.roles.user'),
          })}
          className="admin-select-premium"
          style={{
            padding: '0.6rem 2.5rem 0.6rem 1rem',
            fontSize: '0.85rem',
            minWidth: '140px',
            width: '100%',
            backgroundPosition: 'right 0.8rem center',
          }}
          disabled={isSelf}
          title={isSelf ? t('admin.users.own_role') : undefined}
          value={u.role ?? 'user'}
          onChange={(e) => onRoleChange(u.id, e.target.value)}
        >
          {Object.entries(ROLE_INFO).map(([role, { labelKey }]) => (
            <option key={role} value={role}>
              {t(labelKey)}
            </option>
          ))}
        </select>
      </div>
    </td>
  );
}

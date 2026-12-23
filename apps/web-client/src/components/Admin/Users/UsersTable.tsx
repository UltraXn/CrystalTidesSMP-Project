import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { UserDefinition } from './types';
import { UserTableRow } from './UserTableRow';
import Loader from '../../UI/Loader';

interface UsersTableProps {
  users: UserDefinition[];
  loading: boolean;
  hasSearched: boolean;
  currentUserId?: string;
  canManageRoles: boolean;
  canManageRewards: boolean;
  onEditMedals: (user: UserDefinition) => void;
  onEditAchievements: (user: UserDefinition) => void;
  onRoleChange: (userId: string, role: string) => void;
}

export default function UsersTable({
  users,
  loading,
  hasSearched,
  currentUserId,
  canManageRoles,
  canManageRewards,
  onEditMedals,
  onEditAchievements,
  onRoleChange,
}: Readonly<UsersTableProps>) {
  const { t } = useTranslation();

  return (
    <div
      className="admin-table-container"
      style={{
        overflowX: 'auto',
        scrollbarGutter: 'stable',
        overscrollBehaviorX: 'contain',
        background: 'transparent',
        border: 'none',
      }}
    >
      <table
        className="admin-table users-table-responsive"
        style={{ borderCollapse: 'separate', borderSpacing: '0 0.5rem' }}
      >
        <thead>
          <tr>
            <th
              scope="col"
              style={{
                background: 'transparent',
                border: 'none',
                paddingLeft: '1.5rem',
                color: '#cbd5e1',
              }}
            >
              {t('admin.users.table.user')}
            </th>
            <th
              scope="col"
              className="th-mobile-hide"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#cbd5e1',
              }}
            >
              {t('admin.users.table.id')}
            </th>
            <th
              scope="col"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#cbd5e1',
              }}
            >
              {t('admin.users.table.role')}
            </th>
            <th
              scope="col"
              className="th-mobile-hide"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#cbd5e1',
              }}
            >
              {t('admin.users.gamification')}
            </th>
            {canManageRoles && (
              <th
                scope="col"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#cbd5e1',
                }}
              >
                {t('admin.users.table.change_role')}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <UserTableRow
              key={u.id}
              user={u}
              currentUserId={currentUserId}
              canManageRoles={canManageRoles}
              canManageRewards={canManageRewards}
              onEditMedals={onEditMedals}
              onEditAchievements={onEditAchievements}
              onRoleChange={onRoleChange}
            />
          ))}
        </tbody>
      </table>
      {/* Empty states */}
      {users.length === 0 && hasSearched && !loading && (
        <div
          style={{
            padding: '4rem',
            textAlign: 'center',
            color: 'rgba(255,255,255,0.74)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '1rem',
          }}
        >
          <Search size={48} opacity={0.5} aria-hidden="true" />
          <div>{t('admin.users.no_results')}</div>
        </div>
      )}
      {users.length === 0 && !hasSearched && (
        <div
          style={{
            padding: '4rem',
            textAlign: 'center',
            color: 'rgba(255,255,255,0.74)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '1rem',
          }}
        >
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.05)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Search size={24} opacity={0.7} aria-hidden="true" />
          </div>
          <div>{t('admin.users.initial_msg')}</div>
        </div>
      )}
      {loading && (
        <div style={{ padding: '4rem', display: 'flex', justifyContent: 'center' }}>
          <Loader style={{ height: 'auto', minHeight: '100px' }} />
        </div>
      )}
    </div>
  );
}

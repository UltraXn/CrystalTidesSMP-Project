import { useState } from 'react';

import { useAuth } from '../../context/AuthContext';
import { useAdminPermission } from './adminAccessContext';

import { useTranslation } from 'react-i18next';
import { sendDiscordLog } from '../../services/discordService';

import { Search } from 'lucide-react';
import {
  useAdminSettings,
  useUsers,
  useUpdateUserRole,
  useUpdateUserMetadata,
} from '../../hooks/useAdminData';

import UsersTable from './Users/UsersTable';
import UserMedalsModal from './Users/UserMedalsModal';
import UserAchievementsModal from './Users/UserAchievementsModal';
import UserRoleModal from './Users/UserRoleModal';
import { UserDefinition, MedalDefinition, AchievementDefinition } from './Users/types';

// --- Users Management ---

export default function UsersManager() {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  // Active search query
  const [activeSearch, setActiveSearch] = useState('');

  const [editingUser, setEditingUser] = useState<UserDefinition | null>(null);
  const [editingType, setEditingType] = useState<'medals' | 'achievements' | null>(null);
  const [roleChangeModal, setRoleChangeModal] = useState<{
    userId: string;
    newRole: string;
  } | null>(null);

  // TanStack Query Hooks
  const { data: adminSettings } = useAdminSettings();
  const { data: fetchedUsers, isPending: isLoadingUsers } = useUsers(activeSearch);
  const updateRoleMutation = useUpdateUserRole();
  const updateMetadataMutation = useUpdateUserMetadata();

  const { user } = useAuth();

  const availableMedals = adminSettings?.medals ?? [];
  const availableAchievements = adminSettings?.achievements ?? [];

  const handleSearch = (e: React.SyntheticEvent) => {
    e.preventDefault();
    setActiveSearch(searchQuery);
  };

  const handleRoleChange = (userId: string, newRole: string) => {
    setRoleChangeModal({ userId, newRole });
  };

  const handleRoleChangeSuccess = (targetUserId: string, targetNewRole: string) => {
    const targetUser = (fetchedUsers ?? []).find((u) => u.id === targetUserId);
    const targetName = targetUser?.username ?? targetUser?.email ?? targetUserId;
    const adminName = user?.user_metadata?.username ?? user?.email ?? 'Unknown Admin';

    sendDiscordLog(
      'Admin Action: Role Change',
      `**Admin:** ${adminName}\n**User:** ${targetName}\n**New Role:** ${targetNewRole.toUpperCase()}`,
      'action',
    );

    setRoleChangeModal(null);
  };

  const confirmRoleChange = () => {
    if (!roleChangeModal) return;
    const { userId, newRole } = roleChangeModal;

    updateRoleMutation.mutate(
      { userId, role: newRole },
      {
        onSuccess: () => {
          handleRoleChangeSuccess(userId, newRole);
        },
        onError: () => {
          alert(t('admin.users.error_role'));
        },
      },
    );
  };

  const handleSaveMetadata = async () => {
    if (!editingUser || !editingType) return;

    const values = editingType === 'medals' ? editingUser.medals : editingUser.achievements;

    updateMetadataMutation.mutate(
      {
        userId: editingUser.id,
        type: editingType,
        values: values || [],
      },
      {
        onSuccess: () => {
          setEditingUser(null);
          setEditingType(null);
        },
        onError: () => {
          alert(t('admin.users.error_update', 'Error al actualizar'));
        },
      },
    );
  };

  const toggleMedal = (medalId: number) => {
    if (!editingUser) return;
    const hasMedal = editingUser.medals?.includes(medalId);
    let newMedals = editingUser.medals || [];

    if (hasMedal) {
      newMedals = newMedals.filter((id) => id !== medalId);
    } else {
      newMedals = [...newMedals, medalId];
    }
    setEditingUser({ ...editingUser, medals: newMedals });
  };

  const toggleAchievement = (achievementId: string | number) => {
    if (!editingUser) return;
    const hasAchievement = editingUser.achievements?.includes(achievementId);
    let newAchievements = editingUser.achievements ?? [];

    if (hasAchievement) {
      newAchievements = newAchievements.filter((id) => id !== achievementId);
    } else {
      newAchievements = [...newAchievements, achievementId];
    }
    setEditingUser({ ...editingUser, achievements: newAchievements });
  };

  const canManageRoles = useAdminPermission('roles.assign');
  const canManageRewards = useAdminPermission('rewards.manage');

  return (
    <div
      className="admin-card"
      style={{
        background: 'rgba(10, 10, 15, 0.6)',
        backdropFilter: 'blur(20px)',
        border: '1px solid rgba(255, 255, 255, 0.05)',
        borderRadius: '24px',
        padding: '1.5rem',
      }}
    >
      <div style={{ marginBottom: '2rem' }}>
        <h3
          style={{
            margin: 0,
            fontSize: 'clamp(1.25rem, 4vw, 1.5rem)',
            fontWeight: '900',
            color: '#fff',
            letterSpacing: '-0.5px',
            wordBreak: 'break-word',
          }}
        >
          {t('admin.users.title')}
        </h3>
        <p
          style={{
            margin: '0.5rem 0 0',
            color: 'rgba(255,255,255,0.74)',
            fontSize: 'clamp(0.8rem, 2vw, 0.9rem)',
          }}
        >
          {t('admin.users.subtitle', 'Gestiona los permisos y medallas de la comunidad')}
        </p>
      </div>

      {/* Search Bar */}
      <form
        onSubmit={handleSearch}
        style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}
      >
        <div style={{ flex: '1 1 100%', minWidth: '200px', position: 'relative' }}>
          <input
            aria-label={t('admin.users.search_placeholder', 'Buscar usuarios')}
            type="search"
            placeholder={t('admin.users.search_placeholder')}
            className="admin-input-premium"
            style={{ paddingLeft: '3rem', width: '100%' }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <Search
            style={{
              position: 'absolute',
              left: '1.2rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'rgba(255,255,255,0.65)',
              pointerEvents: 'none',
            }}
            aria-hidden="true"
          />
        </div>
        <button
          type="submit"
          disabled={isLoadingUsers}
          aria-busy={isLoadingUsers}
          className="modal-btn-primary"
          style={{
            flex: '1 1 auto',
            minWidth: '140px',
            minHeight: '52px',
            borderRadius: '16px',
            padding: '0 2rem',
          }}
        >
          {isLoadingUsers ? t('common.searching', 'Buscando...') : t('admin.users.search_btn')}
        </button>
      </form>

      <UsersTable
        users={fetchedUsers || []}
        loading={isLoadingUsers}
        hasSearched={true}
        currentUserId={user?.id}
        canManageRoles={canManageRoles}
        canManageRewards={canManageRewards}
        onEditMedals={(u) => {
          setEditingUser(u);
          setEditingType('medals');
        }}
        onEditAchievements={(u) => {
          setEditingUser(u);
          setEditingType('achievements');
        }}
        onRoleChange={handleRoleChange}
      />

      {/* Medals Modal */}
      {editingUser && editingType === 'medals' && (
        <UserMedalsModal
          user={editingUser}
          availableMedals={availableMedals as MedalDefinition[]}
          onClose={() => {
            setEditingUser(null);
            setEditingType(null);
          }}
          onSave={handleSaveMetadata}
          saving={updateMetadataMutation.isPending}
          onToggleMedal={toggleMedal}
        />
      )}

      {/* Achievements Modal */}
      {editingUser && editingType === 'achievements' && (
        <UserAchievementsModal
          user={editingUser}
          availableAchievements={availableAchievements as AchievementDefinition[]}
          onClose={() => {
            setEditingUser(null);
            setEditingType(null);
          }}
          onSave={handleSaveMetadata}
          saving={updateMetadataMutation.isPending}
          onToggleAchievement={toggleAchievement}
        />
      )}

      {/* Role Change Confirmation Modal */}
      {(() => {
        const targetUser = roleChangeModal?.userId
          ? (fetchedUsers ?? []).find((u) => u.id === roleChangeModal.userId)
          : undefined;
        return targetUser && roleChangeModal ? (
          <UserRoleModal
            user={targetUser}
            newRole={roleChangeModal.newRole}
            onClose={() => setRoleChangeModal(null)}
            onConfirm={confirmRoleChange}
          />
        ) : null;
      })()}
    </div>
  );
}

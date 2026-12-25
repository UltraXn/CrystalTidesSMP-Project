import { X, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { UserDefinition, AchievementDefinition } from './types';
import { useAdminDialog } from '../useAdminDialog';

interface UserAchievementsModalProps {
  readonly user: UserDefinition;
  readonly availableAchievements: AchievementDefinition[];
  readonly onClose: () => void;
  readonly onSave: () => void;
  readonly saving: boolean;
  readonly onToggleAchievement: (id: string | number) => void;
}

export default function UserAchievementsModal({
  user,
  availableAchievements,
  onClose,
  onSave,
  saving,
  onToggleAchievement,
}: Readonly<UserAchievementsModalProps>) {
  const { t } = useTranslation();
  const { dialogRef } = useAdminDialog({ isOpen: true, onClose });
  const activeSet = new Set(user.achievements || []);
  const displayName = user.username ?? (user.email ? user.email.split('@')[0] : 'Usuario');

  return (
    <dialog
      ref={dialogRef}
      open
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="user-achievements-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="premium-modal-overlay"
      style={{ margin: 0, width: '100%', maxWidth: 'none', maxHeight: 'none', border: 'none' }}
    >
      <div className="premium-modal-content">
        <div className="modal-accent-line" />
        <div className="modal-header-premium">
          <div>
            <h3
              id="user-achievements-modal-title"
              style={{ margin: 0, fontSize: '1.25rem', fontWeight: '700' }}
            >
              {t('admin.users.achievements_of', 'Logros de')}{' '}
              <span style={{ color: 'var(--accent)' }}>{displayName}</span>
            </h3>
            <p
              style={{ margin: '0.25rem 0 0', color: 'rgba(255,255,255,0.74)', fontSize: '0.85rem' }}
            >
              {t('admin.users.assign_achievements', 'Asigna logros especiales manuales')}
            </p>
          </div>
          <button
            aria-label={t('common.close', 'Cerrar modal')}
            type="button"
            onClick={onClose}
            className="btn-close-premium"
            style={{ minWidth: '40px', minHeight: '40px' }}
          >
            <X aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body-premium">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
              gap: '1rem',
            }}
          >
            {availableAchievements.map((achievement) => {
              const active = activeSet.has(achievement.id);
              const actionWord = active
                ? t('common.remove', 'Remover')
                : t('common.assign', 'Asignar');
              return (
                <button
                  type="button"
                  key={achievement.id}
                  aria-label={`${actionWord} ${t('admin.users.achievement_noun', 'logro')} ${achievement.name || achievement.id}`}
                  aria-pressed={active}
                  onClick={() => onToggleAchievement(achievement.id)}
                  style={{
                    position: 'relative',
                    minHeight: '88px',
                    padding: '0.75rem',
                    borderRadius: '12px',
                    background: active
                      ? 'color-mix(in oklab, var(--accent) 14%, transparent)'
                      : 'rgba(255,255,255,0.03)',
                    border: active
                      ? '1px solid color-mix(in oklab, var(--accent) 45%, transparent)'
                      : '1px solid rgba(255,255,255,0.1)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    gap: '0.5rem',
                    transition:
                      'background-color 0.2s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  }}
                >
                  <div
                    style={{
                      fontSize: '1.75rem',
                      width: '44px',
                      height: '44px',
                      borderRadius: '10px',
                      background: active
                        ? 'color-mix(in oklab, var(--accent) 22%, transparent)'
                        : 'rgba(255,255,255,0.05)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {achievement.icon || '🏆'}
                  </div>
                  <span
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: active ? '700' : '500',
                      color: active ? '#fff' : 'rgba(255,255,255,0.82)',
                    }}
                  >
                    {achievement.name}
                  </span>
                  {active && (
                    <div
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        top: '6px',
                        right: '6px',
                        width: '16px',
                        height: '16px',
                        borderRadius: '50%',
                        background: 'var(--accent)',
                        color: '#000',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '10px',
                      }}
                    >
                      <Check size={10} />
                    </div>
                  )}
                </button>
              );
            })}
            {availableAchievements.length === 0 && (
              <p
                style={{ color: '#cbd5e1', gridColumn: '1/-1', textAlign: 'center', padding: '2rem' }}
              >
                {t('admin.users.no_achievements', 'No hay logros definidos')}
              </p>
            )}
          </div>
        </div>

        <div className="modal-footer-premium">
          <button type="button" className="modal-btn-secondary" onClick={onClose}>
            {t('common.cancel', 'Cancelar')}
          </button>
          <button type="button" className="modal-btn-primary" onClick={onSave} disabled={saving}>
            {saving
              ? t('common.saving', 'Guardando...')
              : t('admin.users.save_achievements', 'Guardar Logros')}
          </button>
        </div>
      </div>
    </dialog>
  );
}

import React from 'react';
import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

interface GachaUnauthorizedProps {
  userRole: string;
  onMockLogin?: (role: 'user' | 'admin') => void;
}

export const GachaUnauthorized: React.FC<Readonly<GachaUnauthorizedProps>> = ({
  userRole,
  onMockLogin,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="gacha-unauthorized-container">
      <div className="gacha-background-cosmic">
        <div className="cosmic-sphere sphere-1"></div>
        <div className="cosmic-sphere sphere-2"></div>
        <div className="cosmic-sphere sphere-tertiary"></div>
        <div className="cosmic-sphere sphere-accent"></div>
        <div className="cosmic-noise"></div>
      </div>

      <div className="unauthorized-card-premium">
        <div className="lock-section-premium" aria-hidden="true">
          <div className="lock-halo"></div>
          <div className="lock-glow-premium"></div>
          <Lock size={64} className="lock-icon-premium" aria-hidden="true" />
        </div>

        <h1 className="cinematic-title">{t('gacha.unauthorized.title')}</h1>

        <p className="cinematic-desc">{t('gacha.unauthorized.desc')}</p>

        <div className="status-badge-premium">
          <div className="status-dot" aria-hidden="true"></div>
          {t('gacha.unauthorized.current_status', 'ESTADO ACTUAL:')}{' '}
          <span className="role-text">{userRole || t('gacha.unauthorized.guest', 'Invitado')}</span>
        </div>

        <button type="button" className="unauthorized-btn-premium" onClick={() => navigate('/')}>
          <span className="btn-shine" aria-hidden="true"></span>
          {t('gacha.unauthorized.back')}
        </button>

        {import.meta.env.DEV &&
          onMockLogin &&
          (window.location.hostname === 'localhost' ||
            window.location.hostname === '127.0.0.1') && (
            <div className="dev-bypass-box">
              <div className="dev-bypass-divider">
                <span>{t('gacha.unauthorized.dev_env', 'ENTORNO DE DESARROLLO')}</span>
              </div>
              <p className="dev-bypass-tip">
                {t(
                  'gacha.unauthorized.dev_tip',
                  'Simula un usuario en local para probar el diseño y la funcionalidad del gacha:',
                )}
              </p>
              <div className="dev-bypass-buttons">
                <button
                  aria-label={t(
                    'gacha.unauthorized.mock_user_aria',
                    'Simular vista de usuario estándar',
                  )}
                  type="button"
                  className="dev-bypass-btn user-btn"
                  onClick={() => onMockLogin('user')}
                >
                  {t('gacha.unauthorized.mock_user', 'Vista Usuario Estándar')}
                </button>
                <button
                  aria-label={t(
                    'gacha.unauthorized.mock_admin_aria',
                    'Simular vista de administrador',
                  )}
                  type="button"
                  className="dev-bypass-btn admin-btn"
                  onClick={() => onMockLogin('admin')}
                >
                  {t('gacha.unauthorized.mock_admin', 'Vista Administrador (Dev Bar)')}
                </button>
              </div>
            </div>
          )}
      </div>
    </div>
  );
};

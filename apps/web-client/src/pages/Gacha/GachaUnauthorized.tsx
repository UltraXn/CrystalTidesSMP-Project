import React from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
  ACTION_OUTLINE,
  ACTION_PRIMARY,
  EYEBROW,
  NOTICE,
  PAGE_WIDTH,
} from '../../components/Layout/pageStyles';
import AccentTitle from '../../components/UI/AccentTitle';

interface GachaUnauthorizedProps {
  userRole: string;
  onMockLogin?: (role: 'user' | 'admin') => void;
}

export const GachaUnauthorized: React.FC<Readonly<GachaUnauthorizedProps>> = ({
  userRole,
  onMockLogin,
}) => {
  const { t } = useTranslation();
  const showDevTools =
    import.meta.env.DEV && ['localhost', '127.0.0.1'].includes(window.location.hostname);

  return (
    <div className="flex min-h-dvh flex-col pt-24">
      <div className="border-white/8 border-b">
        <div
          className={`${PAGE_WIDTH} ${EYEBROW} flex flex-wrap items-center justify-between gap-3 py-5`}
        >
          <span className="inline-flex items-center gap-2.5 text-gray-200">
            <span aria-hidden="true" className="size-2 rounded-full bg-red-400" />
            {t('gacha.unauthorized.status')}
          </span>
          <span className="text-red-400">{t('gacha.unauthorized.staff_only')}</span>
        </div>
      </div>

      <div
        className={`${PAGE_WIDTH} grid flex-1 content-center gap-12 py-16 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-center lg:gap-24`}
      >
        <div className="min-w-0">
          <Lock className="mb-8 size-11 text-red-400" strokeWidth={1.75} aria-hidden="true" />
          <h1 className="[&_em]:text-(--accent) text-[clamp(2.5rem,1.2rem+5.4vw,5.5rem)]/[1.03] font-extrabold tracking-[-0.03em] text-white [&_em]:block">
            <AccentTitle
              title={t('gacha.unauthorized.title')}
              accent={t('gacha.unauthorized.title_accent')}
            />
          </h1>
          <p className="section-intro mt-7">{t('gacha.unauthorized.desc')}</p>
          <p
            className={`${EYEBROW} border-white/8 my-8 flex items-center gap-3 border-y py-4 text-gray-400`}
          >
            <span aria-hidden="true" className="size-2 rounded-full bg-amber-400" />
            {t('gacha.unauthorized.current_status', 'ESTADO ACTUAL:')}
            <span className="text-white">
              {userRole || t('gacha.unauthorized.guest', 'Invitado')}
            </span>
          </p>
          <Link to="/" className={ACTION_PRIMARY}>
            {t('gacha.unauthorized.back')}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {showDevTools && onMockLogin && (
          <div className="space-y-4">
            <div className={`${NOTICE} border-red-400/70`}>
              <h2 className={`${EYEBROW} text-red-400`}>
                {t('gacha.unauthorized.dev_env', 'ENTORNO DE DESARROLLO')}
              </h2>
              <p className="mt-3 text-base text-gray-200">
                {t(
                  'gacha.unauthorized.dev_tip',
                  'Simula un usuario en local para probar el diseño y la funcionalidad del gacha:',
                )}
              </p>
            </div>
            <button
              aria-label={t(
                'gacha.unauthorized.mock_user_aria',
                'Simular vista de usuario estándar',
              )}
              type="button"
              className={`${ACTION_OUTLINE} justify-between! w-full`}
              onClick={() => onMockLogin('user')}
            >
              {t('gacha.unauthorized.mock_user', 'Vista Usuario Estándar')}
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
            <button
              aria-label={t('gacha.unauthorized.mock_admin_aria', 'Simular vista de administrador')}
              type="button"
              className={`${ACTION_OUTLINE} justify-between! border-purple-400/70! text-purple-300! w-full`}
              onClick={() => onMockLogin('admin')}
            >
              {t('gacha.unauthorized.mock_admin', 'Vista Administrador (Dev Bar)')}
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

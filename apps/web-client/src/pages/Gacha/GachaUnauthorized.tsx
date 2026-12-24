import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ACTION_OUTLINE, ACTION_PRIMARY, PAGE_WIDTH } from '../../components/Layout/pageStyles';
import AccentTitle from '../../components/UI/AccentTitle';
import { GachaCabinetStage } from './GachaCabinetStage';
import { GachaPillars, PILLARS_GUTTER } from './GachaPillars';

interface GachaUnauthorizedProps {
  onMockLogin?: (role: 'user' | 'admin') => void;
}

export function GachaUnauthorized({ onMockLogin }: Readonly<GachaUnauthorizedProps>) {
  const { t } = useTranslation();
  const showDevTools =
    import.meta.env.DEV && ['localhost', '127.0.0.1'].includes(window.location.hostname);

  return (
    <div
      className={`${PAGE_WIDTH} ${PILLARS_GUTTER} grid min-h-dvh content-center items-center gap-10 pb-28 pt-28 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] md:pb-16 lg:gap-20`}
    >
      <GachaPillars />
      <div className="min-w-0">
        <h1 className="[&_em]:text-(--accent) text-[clamp(2.5rem,1.6rem+4vw,4.5rem)]/[1.05] font-extrabold tracking-[-0.03em] text-white">
          <AccentTitle title={t('gacha.hero_title')} accent={t('gacha.hero_accent')} />
        </h1>
        <p className="section-intro mt-6">{t('gacha.unauthorized.desc')}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/login" className={ACTION_PRIMARY}>
            {t('navbar.login')}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link to="/register" className={ACTION_OUTLINE}>
            {t('gacha.unauthorized.register')}
          </Link>
        </div>

        {showDevTools && onMockLogin && (
          <div className="mt-12 border-t border-white/10 pt-6">
            <p className="text-sm text-gray-300">{t('gacha.unauthorized.dev_tip')}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" className={ACTION_OUTLINE} onClick={() => onMockLogin('user')}>
                {t('gacha.unauthorized.mock_user')}
              </button>
              <button type="button" className={ACTION_OUTLINE} onClick={() => onMockLogin('admin')}>
                {t('gacha.unauthorized.mock_admin')}
              </button>
            </div>
          </div>
        )}
      </div>
      <GachaCabinetStage level={0} className="h-96 md:h-[min(40rem,70dvh)]" />
    </div>
  );
}

import { useTranslation } from 'react-i18next';
import { Shield } from 'lucide-react';
import { SkeletonBone } from '../../Home/skeletons/SkeletonParts';
import { LoadingRegion } from '../../Skeletons/SkeletonBlocks';
import { useTwoFactorAuth, UseTwoFactorAuthOptions } from './useTwoFactorAuth';
import { TwoFactorSetupBox } from './TwoFactorSetupBox';
import { TwoFactorDisableBox } from './TwoFactorDisableBox';

export type TwoFactorSetupProps = UseTwoFactorAuthOptions;

export default function TwoFactorSetup(props: Readonly<TwoFactorSetupProps> = {}) {
  const { t } = useTranslation();
  const {
    enabled,
    loading,
    confirming,
    setupData,
    token,
    setToken,
    error,
    success,
    setSuccess,
    handleSetup,
    handleEnable,
    handleDisable,
  } = useTwoFactorAuth(props);

  if (loading)
    return (
      <LoadingRegion>
        <SkeletonBone className="h-44 rounded-xl" />
      </LoadingRegion>
    );

  return (
    <div
      className="security-card"
      style={{
        background: 'rgba(255,255,255,0.03)',
        padding: '1.5rem',
        borderRadius: '12px',
        border: '1px solid rgba(255,255,255,0.05)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
        <div
          style={{
            background: 'rgba(59, 130, 246, 0.2)',
            color: '#3b82f6',
            padding: '10px',
            borderRadius: '50%',
          }}
        >
          <Shield size={20} />
        </div>
        <div>
          <h3 style={{ margin: 0, color: '#fff' }}>
            {t('account.security.2fa_title', 'Two-Factor Authentication')}
          </h3>
          <p style={{ margin: '4px 0 0', color: '#a1a1aa', fontSize: '0.9rem' }}>
            {enabled
              ? t('account.security.2fa_active', 'Your account is secured with 2FA.')
              : t(
                  'account.security.2fa_inactive',
                  'Add an extra layer of security to your account.',
                )}
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            color: '#fca5a5',
            background: 'rgba(239, 68, 68, 0.14)',
            border: '1px solid rgba(248, 113, 113, 0.3)',
            padding: '0.8rem',
            borderRadius: '8px',
            marginBottom: '1rem',
            fontSize: '0.9rem',
          }}
        >
          {error}
        </div>
      )}
      {success && (
        <output
          aria-live="polite"
          style={{
            display: 'block',
            color: '#6ee7b7',
            background: 'rgba(16, 185, 129, 0.14)',
            border: '1px solid rgba(52, 211, 153, 0.3)',
            padding: '0.8rem',
            borderRadius: '8px',
            marginBottom: '1rem',
            fontSize: '0.9rem',
          }}
        >
          {success}
        </output>
      )}

      {!enabled && !setupData && (
        <button
          type="button"
          onClick={handleSetup}
          className="btn-primary focus-visible:outline-(--accent) focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
          style={{
            background: 'var(--accent)',
            color: '#000',
            fontWeight: 'bold',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            minHeight: '44px',
            padding: '0.8rem 1.5rem',
            borderRadius: '8px',
            border: 'none',
            cursor: 'pointer',
            width: '100%',
            transition:
              'color 0.2s, background-color 0.2s, border-color 0.2s, opacity 0.2s, transform 0.15s',
          }}
        >
          {t('account.security.setup_2fa', 'Setup 2FA')}
        </button>
      )}

      {!enabled && setupData && (
        <TwoFactorSetupBox
          setupData={setupData}
          token={token}
          onTokenChange={setToken}
          confirming={confirming}
          onEnable={handleEnable}
          onCopySecret={() => {
            navigator.clipboard.writeText(setupData.secret);
            setSuccess(t('account.security.copied', 'Copiado!'));
            setTimeout(() => setSuccess(''), 2000);
          }}
        />
      )}

      {enabled && (
        <TwoFactorDisableBox
          token={token}
          onTokenChange={setToken}
          onDisable={handleDisable}
          loading={loading}
        />
      )}
    </div>
  );
}

import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import Loader from '../../UI/Loader';

interface TwoFactorDisableBoxProps {
  token: string;
  onTokenChange: (value: string) => void;
  onDisable: () => void;
  loading: boolean;
}

export function TwoFactorDisableBox({
  token,
  onTokenChange,
  onDisable,
  loading,
}: Readonly<TwoFactorDisableBoxProps>) {
  const { t } = useTranslation();
  const hasCode = token.length === 6;

  return (
    <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
      <input
        aria-label={t('account.security.2fa_disable_code_label', 'Current 2FA code')}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="000000"
        value={token}
        onChange={(e) => onTokenChange(e.target.value.replace(/\D/g, ''))}
        className="focus-visible:outline-(--accent) focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{
          padding: '0.75rem',
          minHeight: '44px',
          borderRadius: '8px',
          border: '1px solid rgba(255, 255, 255, 0.28)',
          background: '#18181b',
          color: '#fff',
          fontSize: '1.1rem',
          fontVariantNumeric: 'tabular-nums',
          width: '132px',
          textAlign: 'center',
          letterSpacing: '2px',
        }}
      />
      <button
        type="button"
        onClick={onDisable}
        disabled={loading || !hasCode}
        className="focus-visible:outline-red-400 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{
          background: 'rgba(239, 68, 68, 0.16)',
          color: '#fca5a5',
          border: '1px solid rgba(248, 113, 113, 0.4)',
          minHeight: '44px',
          padding: '0.75rem 1.5rem',
          borderRadius: '8px',
          cursor: hasCode ? 'pointer' : 'not-allowed',
          opacity: hasCode ? 1 : 0.65,
          fontWeight: '600',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          justifyContent: 'center',
          transition: 'background-color 0.2s, border-color 0.2s, opacity 0.2s, transform 0.15s',
        }}
      >
        {loading ? (
          <Loader minimal />
        ) : (
          <>
            <Trash2 size={14} aria-hidden="true" /> {t('account.security.disable_2fa', 'Disable 2FA')}
          </>
        )}
      </button>
    </div>
  );
}

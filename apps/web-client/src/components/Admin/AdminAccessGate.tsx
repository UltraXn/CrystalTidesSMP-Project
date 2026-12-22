import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { KeyRound, Shield, WifiOff, type LucideIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAdminAccess } from '../../hooks/useAdminAccess';
import { API_ERROR_CODES, ApiError, getApiErrorMessage } from '../../services/apiError';
import { ADMIN_ACCESS_KEY } from '../../services/queryClient';
import TwoFactorSetup from '../Profile/Security/TwoFactorSetup';
import Loader from '../UI/Loader';
import Admin2FAModal from './Admin2FAModal';
import { AdminAccessContext } from './adminAccessContext';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const LONGEST_ACCESS = 15 * MINUTE;

const screenStyle: CSSProperties = {
  minHeight: '100dvh',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '1rem',
  padding: '1.5rem',
  textAlign: 'center',
  background: '#0a0a0a',
  color: '#fff',
};

function Waiting({ text }: Readonly<{ text: string }>) {
  return (
    <div style={screenStyle}>
      <Loader text={text} style={{ height: 'auto', minHeight: 'auto' }} />
    </div>
  );
}

interface StepProps {
  icon: LucideIcon;
  title: string;
  text: string;
  children?: ReactNode;
}

/** A step that takes the place of the panel: nothing of it is rendered behind. */
function Step({ icon: Icon, title, text, children }: Readonly<StepProps>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <main style={screenStyle}>
      <Icon size={64} color="#f87171" aria-hidden="true" />
      <h1 style={{ fontSize: '2rem' }}>{title}</h1>
      <p style={{ color: '#cbd5e1', maxWidth: '36rem' }}>{text}</p>
      {children}
      <button type="button" className="modal-btn-secondary" onClick={() => navigate('/')}>
        {t('admin.access_denied.back_home')}
      </button>
    </main>
  );
}

function ClosedPanel({ error }: Readonly<{ error: Error }>) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const askAgain = () => void queryClient.resetQueries({ queryKey: [ADMIN_ACCESS_KEY] });
  const code = error instanceof ApiError ? error.code : undefined;

  if (code === API_ERROR_CODES.INSUFFICIENT_PERMISSIONS) {
    return (
      <Step
        icon={Shield}
        title={t('admin.access_denied.title')}
        text={t('admin.access_denied.msg')}
      />
    );
  }
  if (code === API_ERROR_CODES.ENROLMENT_REQUIRED) {
    return (
      <Step
        icon={KeyRound}
        title={t('admin.access.enrol_title')}
        text={t('admin.access.enrol_text')}
      >
        <div style={{ width: '100%', maxWidth: '28rem', textAlign: 'left' }}>
          <TwoFactorSetup />
        </div>
      </Step>
    );
  }
  if (code === API_ERROR_CODES.SECOND_FACTOR_REQUIRED) {
    return <Admin2FAModal isOpen onVerified={askAgain} onClose={() => navigate('/')} />;
  }
  if (error instanceof ApiError && error.status === 401) {
    return (
      <Step
        icon={KeyRound}
        title={t('admin.access.session_title')}
        text={t('api_errors.unauthorized')}
      >
        {/* Signing out leaves no user, and that sends to the login page. */}
        <button type="button" className="btn-primary" onClick={() => void logout()}>
          {t('admin.access.sign_in')}
        </button>
      </Step>
    );
  }
  return (
    <Step
      icon={WifiOff}
      title={t('admin.access.unavailable_title')}
      text={getApiErrorMessage(t, error)}
    >
      <button type="button" className="btn-primary" onClick={askAgain}>
        {t('admin.access.retry')}
      </button>
    </Step>
  );
}

/**
 * Asks again when the access should have expired. The answer decides, not this clock: if
 * it is ahead and the server still agrees, the panel stays open and asks every minute.
 */
function useRecheckOnExpiry(
  expiresAt: string | undefined,
  answeredAt: number,
  recheck: () => unknown,
) {
  useEffect(() => {
    if (!expiresAt) return;
    const left = Date.parse(expiresAt) - Date.now();
    const delay = left > 0 ? Math.min(left, LONGEST_ACCESS) + SECOND : MINUTE;
    const timer = setTimeout(() => void recheck(), delay);
    return () => clearTimeout(timer);
  }, [expiresAt, answeredAt, recheck]);
}

/** Mounts the panel only while the server grants the access; until then it asks for nothing else. */
export default function AdminAccessGate({ children }: Readonly<{ children: ReactNode }>) {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const { data: access, error, dataUpdatedAt, refetch } = useAdminAccess();
  useRecheckOnExpiry(access?.expiresAt, dataUpdatedAt, refetch);

  if (loading) return <Waiting text={t('admin.loading_panel')} />;
  if (!user) return <Navigate to="/login" replace />;
  if (error) return <ClosedPanel error={error} />;
  if (!access) return <Waiting text={t('admin.access.checking')} />;
  return <AdminAccessContext value={access}>{children}</AdminAccessContext>;
}

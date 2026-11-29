import { useState, useEffect } from 'react';
import { Users, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Loader from '../../UI/Loader';
import { formatDate } from '../../../utils/date';
import { loadEventRegistrations } from '../../../services/eventService';
import { useAdminDialog } from '../useAdminDialog';
import { Registration } from './types';

const STYLES = {
  BORDER_DIVIDER: '1px solid rgba(255,255,255,0.08)',
  HEADER_PADDING: '2rem 2.5rem',
  MUTED_WHITE: 'rgba(255,255,255,0.74)',
  ACCENT_COLOR: 'var(--accent)',
} as const;

interface RegistrationsModalProps {
  eventId: number;
  onClose: () => void;
  API_URL: string;
  mockRegistrations?: Registration[];
}

interface RegistrationAvatarProps {
  avatarUrl?: string | null;
}

function RegistrationAvatar({ avatarUrl }: Readonly<RegistrationAvatarProps>) {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
        }}
        alt="avatar"
      />
    );
  }

  return (
    <div
      style={{
        color: STYLES.MUTED_WHITE,
        fontSize: '1rem',
        fontWeight: '900',
      }}
    >
      CT
    </div>
  );
}

function RegistrationStatusIndicator() {
  return (
    <div
      style={{
        width: 10,
        height: 10,
        borderRadius: '50%',
        background: STYLES.ACCENT_COLOR,
        boxShadow: `0 0 10px ${STYLES.ACCENT_COLOR}`,
      }}
    />
  );
}

interface RegistrationRowProps {
  registration: Registration;
  unknownUserLabel: string;
}

function RegistrationRow({ registration, unknownUserLabel }: Readonly<RegistrationRowProps>) {
  const username = registration.profiles?.username ?? unknownUserLabel;
  const formattedDate = formatDate(registration.created_at);

  return (
    <div className="registration-item">
      <div className="reg-avatar-ring">
        <div className="reg-avatar-content">
          <RegistrationAvatar avatarUrl={registration.profiles?.avatar_url} />
        </div>
      </div>
      <div className="reg-info">
        <div className="reg-name">{username}</div>
        <div className="reg-date">{formattedDate}</div>
      </div>
      <RegistrationStatusIndicator />
    </div>
  );
}

function RegistrationsLoadingState({ label }: Readonly<{ label: string }>) {
  return (
    <div
      style={{
        padding: '4rem 0',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '1.5rem',
      }}
    >
      <Loader style={{ height: 'auto', minHeight: '60px' }} />
      <span
        style={{
          fontSize: '0.9rem',
          color: STYLES.MUTED_WHITE,
          fontWeight: '800',
          textTransform: 'uppercase',
          letterSpacing: '1px',
        }}
      >
        {label}
      </span>
    </div>
  );
}

function RegistrationsEmptyState({ label }: Readonly<{ label: string }>) {
  return (
    <div className="poll-empty-state" style={{ padding: '3rem 1rem', marginTop: 0 }}>
      <Users size={40} aria-hidden="true" style={{ color: 'rgba(255,255,255,0.35)' }} />
      <p style={{ color: STYLES.MUTED_WHITE, fontWeight: '800', textWrap: 'pretty' }}>{label}</p>
    </div>
  );
}

interface RegistrationsBodyProps {
  loading: boolean;
  registrations: Registration[];
}

function RegistrationsBody({ loading, registrations }: Readonly<RegistrationsBodyProps>) {
  const { t } = useTranslation();

  if (loading) {
    return <RegistrationsLoadingState label={t('admin.events.registrations.loading')} />;
  }

  if (registrations.length === 0) {
    return <RegistrationsEmptyState label={t('admin.events.registrations.empty')} />;
  }

  const unknownUserLabel = t('admin.events.registrations.unknown_user');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {registrations.map((reg) => (
        <RegistrationRow key={reg.id} registration={reg} unknownUserLabel={unknownUserLabel} />
      ))}
    </div>
  );
}

export default function RegistrationsModal({
  eventId,
  onClose,
  API_URL,
  mockRegistrations,
}: Readonly<RegistrationsModalProps>) {
  const { t } = useTranslation();
  const { dialogRef } = useAdminDialog({ isOpen: true, onClose });
  const [registrations, setRegistrations] = useState<Registration[]>(mockRegistrations || []);
  const [loading, setLoading] = useState(!mockRegistrations);

  useEffect(() => {
    let ignore = false;

    const loadRegistrations = async () => {
      if (mockRegistrations) return;
      try {
        const data = await loadEventRegistrations(API_URL, eventId);
        if (!ignore) setRegistrations(data);
      } catch (error) {
        console.error(error);
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    loadRegistrations();
    return () => {
      ignore = true;
    };
  }, [eventId, API_URL, mockRegistrations]);

  return (
    <dialog
      ref={dialogRef}
      open
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="registrations-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="sync-modal-overlay"
      style={{
        border: 'none',
        margin: 0,
        padding: 0,
        width: '100%',
        height: '100dvh',
        maxWidth: 'none',
        maxHeight: 'none',
        background: 'transparent',
      }}
    >
      <div
        className="sync-modal-content poll-modal-content"
        style={{
          maxWidth: '550px',
          maxHeight: '85dvh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div className="modal-accent-line" />

        <div
          className="poll-form-header"
          style={{
            padding: STYLES.HEADER_PADDING,
            borderBottom: STYLES.BORDER_DIVIDER,
          }}
        >
          <h3
            id="registrations-modal-title"
            style={{
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              fontSize: '1.4rem',
              fontWeight: '900',
              color: '#fff',
            }}
          >
            <Users style={{ color: STYLES.ACCENT_COLOR }} aria-hidden="true" />
            {t('admin.events.registrations.title')}{' '}
            <span className="tabular-nums">({registrations.length})</span>
          </h3>
          <button
            aria-label={t('common.close', 'Cerrar ventana')}
            type="button"
            onClick={onClose}
            className="btn-close-mini"
          >
            <X aria-hidden="true" />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: STYLES.HEADER_PADDING }}>
          <RegistrationsBody loading={loading} registrations={registrations} />
        </div>

        <div
          style={{
            padding: '1.5rem 2.5rem',
            borderTop: STYLES.BORDER_DIVIDER,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            className="modal-btn-primary"
            style={{ height: '44px', padding: '0 2rem' }}
          >
            {t('admin.events.close_btn', 'Cerrar')}
          </button>
        </div>
      </div>
    </dialog>
  );
}

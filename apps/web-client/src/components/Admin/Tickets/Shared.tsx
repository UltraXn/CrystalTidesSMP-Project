import { AlertCircle, CheckCircle, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAdminDialog } from '../useAdminDialog';

interface CustomAlertProps {
  message: string;
  type?: 'error' | 'success' | 'warning';
  onClose: () => void;
}

const colors: Record<string, string> = { error: '#f87171', success: '#34d399', warning: '#facc15' };

const ICONS = {
  error: AlertCircle,
  success: CheckCircle,
  warning: AlertTriangle,
} as const;

export function CustomAlert({ message, type = 'error', onClose }: Readonly<CustomAlertProps>) {
  const { t } = useTranslation();
  const { dialogRef } = useAdminDialog({ isOpen: true, onClose });
  const Icon = ICONS[type] ?? AlertTriangle;

  const titles: Record<string, string> = {
    error: t('admin.alerts.error_title', 'Error'),
    success: t('admin.alerts.success_title', 'Éxito'),
    warning: t('admin.alerts.warning_title', 'Advertencia'),
  };

  return (
    <dialog
      ref={dialogRef}
      open
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="ticket-custom-alert-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="modal-overlay"
      style={{
        zIndex: 100000,
        margin: 0,
        width: '100%',
        height: '100dvh',
        maxWidth: 'none',
        maxHeight: 'none',
        border: 'none',
      }}
    >
      <div
        className="admin-card modal-content"
        style={{
          width: '400px',
          maxWidth: '90%',
          textAlign: 'center',
          padding: '2rem',
          border: `1px solid ${colors[type]}`,
          boxShadow: `0 0 30px ${colors[type]}20`,
        }}
      >
        <div style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'center' }}>
          <Icon size={48} color={colors[type]} aria-hidden="true" />
        </div>
        <h3 id="ticket-custom-alert-title" style={{ marginBottom: '1rem', color: '#fff', fontSize: '1.5rem' }}>
          {titles[type] || t('admin.alerts.warning_title')}
        </h3>
        <p style={{ color: '#e2e8f0', marginBottom: '2rem', lineHeight: '1.6' }}>{message}</p>
        <button
          type="button"
          onClick={onClose}
          className="btn-primary"
          style={{
            width: '100%',
            minHeight: '44px',
            justifyContent: 'center',
            background: colors[type],
            color: '#000',
            fontWeight: 'bold',
          }}
        >
          {t('admin.alerts.accept', 'Aceptar')}
        </button>
      </div>
    </dialog>
  );
}

interface CustomConfirmProps {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function CustomConfirm({ message, onConfirm, onCancel }: Readonly<CustomConfirmProps>) {
  const { t } = useTranslation();
  const { dialogRef } = useAdminDialog({ isOpen: true, onClose: onCancel });
  return (
    <dialog
      ref={dialogRef}
      open
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="ticket-custom-confirm-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="modal-overlay"
      style={{
        zIndex: 100000,
        margin: 0,
        width: '100%',
        height: '100dvh',
        maxWidth: 'none',
        maxHeight: 'none',
        border: 'none',
      }}
    >
      <div
        className="admin-card modal-content"
        style={{
          width: '400px',
          maxWidth: '90%',
          textAlign: 'center',
          padding: '2rem',
          border: '1px solid #facc15',
          boxShadow: '0 0 30px rgba(250, 204, 21, 0.2)',
        }}
      >
        <div style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'center' }}>
          <AlertTriangle size={48} color="#facc15" aria-hidden="true" />
        </div>
        <h3 id="ticket-custom-confirm-title" style={{ marginBottom: '1rem', color: '#fff', fontSize: '1.5rem' }}>
          {t('admin.alerts.confirm_title', 'Confirmar Acción')}
        </h3>
        <p style={{ color: '#e2e8f0', marginBottom: '2rem', lineHeight: '1.6' }}>{message}</p>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button
            type="button"
            onClick={onCancel}
            className="btn-secondary"
            style={{ flex: 1, minHeight: '44px', justifyContent: 'center' }}
          >
            {t('admin.tickets.create_modal.cancel', 'Cancelar')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="btn-primary"
            style={{
              flex: 1,
              minHeight: '44px',
              justifyContent: 'center',
              background: '#b91c1c',
              color: '#fff',
              fontWeight: 'bold',
            }}
          >
            {t('admin.tickets.actions.delete', 'Eliminar')}
          </button>
        </div>
      </div>
    </dialog>
  );
}

const PRIORITY_COLORS: Record<string, string> = {
  low: '#4ade80',
  medium: '#facc15',
  high: '#fb923c',
  urgent: '#f87171',
};

export function PriorityBadge({ priority }: Readonly<{ priority: string }>) {
  const { t } = useTranslation();
  const labels: Record<string, string> = {
    low: t('admin.tickets.priority.low', 'Baja'),
    medium: t('admin.tickets.priority.medium', 'Media'),
    high: t('admin.tickets.priority.high', 'Alta'),
    urgent: t('admin.tickets.priority.urgent', 'Urgente'),
  };
  return (
    <span
      style={{
        color: PRIORITY_COLORS[priority] || PRIORITY_COLORS.medium,
        fontWeight: 'bold',
        fontSize: '0.85rem',
        textTransform: 'capitalize',
      }}
    >
      {labels[priority] || priority}
    </span>
  );
}

export function StatusBadge({ status }: Readonly<{ status: string }>) {
  const { t } = useTranslation();
  let color = '#cbd5e1';
  if (status === 'open') color = '#60a5fa';
  if (status === 'pending') color = '#facc15';
  if (status === 'resolved') color = '#4ade80';
  if (status === 'closed') color = '#cbd5e1';

  const labels: Record<string, string> = {
    open: t('admin.tickets.status.open', 'Abierto'),
    pending: t('admin.tickets.status.pending', 'Pendiente'),
    resolved: t('admin.tickets.status.resolved', 'Resuelto'),
    closed: t('admin.tickets.status.closed', 'Cerrado'),
  };

  return (
    <span
      className="status-chip"
      style={{
        background: `${color}20`,
        color: color,
        border: `1px solid ${color}40`,
        padding: '2px 8px',
        borderRadius: '12px',
        fontSize: '0.75rem',
        textTransform: 'uppercase',
        fontWeight: 'bold',
      }}
    >
      {labels[status] || status}
    </span>
  );
}

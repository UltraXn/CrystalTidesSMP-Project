import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { m, AnimatePresence } from 'framer-motion';
import { AlertCircle, CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface PremiumAlertProps {
  isOpen: boolean;
  title?: string;
  message: string;
  onClose: () => void;
  variant?: 'error' | 'success' | 'warning' | 'info';
}

export default function PremiumAlert({
  isOpen,
  title,
  message,
  onClose,
  variant = 'info',
}: PremiumAlertProps) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const themes = {
    error: {
      primary: '#b91c1c',
      iconColor: '#f87171',
      glow: 'rgba(239, 68, 68, 0.2)',
      icon: AlertCircle,
      iconLabel: 'Alert Circle',
      defaultTitle: t('admin.alerts.error_title', 'Error'),
    },
    success: {
      primary: '#047857',
      iconColor: '#34d399',
      glow: 'rgba(16, 185, 129, 0.2)',
      icon: CheckCircle2,
      iconLabel: 'Check Circle',
      defaultTitle: t('admin.alerts.success_title', 'Éxito'),
    },
    warning: {
      primary: '#facc15',
      iconColor: '#facc15',
      glow: 'rgba(250, 204, 21, 0.2)',
      icon: AlertTriangle,
      iconLabel: 'Alert Triangle',
      defaultTitle: t('admin.alerts.warning_title', 'Atención'),
    },
    info: {
      primary: '#1d4ed8',
      iconColor: '#60a5fa',
      glow: 'rgba(59, 130, 246, 0.2)',
      icon: Info,
      iconLabel: 'Info',
      defaultTitle: t('admin.alerts.info_title', 'Información'),
    },
  };

  const currentTheme = themes[variant];
  const Icon = currentTheme.icon;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="modal-overlay"
          style={{ zIndex: 1000000, backdropFilter: 'blur(12px)', background: 'rgba(0,0,0,0.8)' }}
        >
          <button
            type="button"
            aria-label={t('common.dismiss_backdrop', 'Descartar fondo del diálogo')}
            tabIndex={-1}
            onClick={onClose}
            style={{
              position: 'fixed',
              inset: 0,
              width: '100%',
              height: '100%',
              background: 'transparent',
              border: 'none',
              padding: 0,
              cursor: 'default',
            }}
          />
          <m.dialog
            open
            aria-modal="true"
            aria-labelledby="premium-alert-title"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="admin-card"
            style={{
              width: '420px',
              maxWidth: '90%',
              textAlign: 'center',
              padding: '2.5rem',
              background: '#0a0a0a',
              border: `1px solid ${currentTheme.iconColor}50`,
              boxShadow: `0 20px 60px rgba(0,0,0,0.8), 0 0 40px ${currentTheme.glow}`,
              borderRadius: '28px',
              position: 'relative',
              zIndex: 1,
              overflow: 'hidden',
            }}
          >
            {/* Close button X */}
            <button
              aria-label={t('common.close', 'Cerrar')}
              type="button"
              onClick={onClose}
              style={{
                position: 'absolute',
                top: '1rem',
                right: '1rem',
                background: 'transparent',
                border: 'none',
                color: 'rgba(255,255,255,0.78)',
                cursor: 'pointer',
                minWidth: '44px',
                minHeight: '44px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '10px',
                zIndex: 10,
              }}
              className="hover-scale active:scale-[0.96]"
            >
              <X size={18} aria-hidden="true" />
            </button>

            <div style={{ position: 'relative', zIndex: 1 }}>
              <div
                style={{
                  marginBottom: '1.5rem',
                  display: 'flex',
                  justifyContent: 'center',
                }}
              >
                <div
                  aria-hidden="true"
                  style={{
                    padding: '1.2rem',
                    borderRadius: '20px',
                    background: `${currentTheme.iconColor}18`,
                    border: `1px solid ${currentTheme.iconColor}40`,
                  }}
                >
                  <Icon size={40} color={currentTheme.iconColor} aria-hidden="true" />
                </div>
              </div>

              <h3
                id="premium-alert-title"
                style={{
                  marginBottom: '1rem',
                  color: '#fff',
                  fontSize: '1.6rem',
                  fontWeight: 900,
                  letterSpacing: '-0.5px',
                }}
              >
                {title ?? currentTheme.defaultTitle}
              </h3>

              <p
                style={{
                  color: 'rgba(255,255,255,0.84)',
                  marginBottom: '2.5rem',
                  lineHeight: '1.6',
                  fontSize: '1rem',
                }}
              >
                {message}
              </p>

              <button
                type="button"
                onClick={onClose}
                className="hover-lift active:scale-[0.96]"
                style={{
                  width: '100%',
                  minHeight: '44px',
                  justifyContent: 'center',
                  padding: '0.9rem 1rem',
                  background: currentTheme.primary,
                  color: variant === 'warning' ? '#000' : '#fff',
                  borderRadius: '16px',
                  border: 'none',
                  fontWeight: '800',
                  cursor: 'pointer',
                  fontSize: '1rem',
                  boxShadow: `0 8px 20px ${currentTheme.glow}`,
                  transition: 'filter 0.15s ease, transform 0.15s ease',
                }}
              >
                {t('admin.alerts.accept', 'Aceptar')}
              </button>
            </div>
          </m.dialog>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

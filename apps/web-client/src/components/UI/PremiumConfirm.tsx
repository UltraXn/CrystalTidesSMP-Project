import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { m, AnimatePresence } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';

import { useTranslation } from 'react-i18next';

interface PremiumConfirmProps {
  isOpen: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  variant?: 'danger' | 'warning' | 'info';
}

const colors = {
  danger: {
    primary: '#dc2626',
    iconColor: '#f87171',
    glow: 'rgba(239, 68, 68, 0.2)',
    text: '#fff',
  },
  warning: {
    primary: '#facc15',
    iconColor: '#facc15',
    glow: 'rgba(250, 204, 21, 0.2)',
    text: '#000',
  },
  info: {
    primary: '#1d4ed8',
    iconColor: '#60a5fa',
    glow: 'rgba(59, 130, 246, 0.2)',
    text: '#fff',
  },
};

export default function PremiumConfirm({
  isOpen,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  variant = 'danger',
}: PremiumConfirmProps) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const currentTheme = colors[variant];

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
            onClick={onCancel}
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
            aria-labelledby="premium-confirm-title"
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
            {/* Background Decoration */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: '-50px',
                left: '-50px',
                width: '150px',
                height: '150px',
                background: currentTheme.glow,
                filter: 'blur(50px)',
                borderRadius: '50%',
                zIndex: 0,
              }}
            />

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
                  <AlertTriangle size={40} color={currentTheme.iconColor} aria-hidden="true" />
                </div>
              </div>

              <h3
                id="premium-confirm-title"
                style={{
                  marginBottom: '1rem',
                  color: '#fff',
                  fontSize: '1.6rem',
                  fontWeight: 900,
                  letterSpacing: '-0.5px',
                }}
              >
                {title ?? t('admin.alerts.confirm_title', 'Confirmar Acción')}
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

              <div style={{ display: 'flex', gap: '1rem' }}>
                <button
                  type="button"
                  onClick={onCancel}
                  className="hover-lift active:scale-[0.96]"
                  style={{
                    flex: 1,
                    minHeight: '44px',
                    justifyContent: 'center',
                    padding: '0.9rem 1rem',
                    background: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(255,255,255,0.28)',
                    borderRadius: '16px',
                    color: '#e4e4e7',
                    fontWeight: '700',
                    cursor: 'pointer',
                    fontSize: '0.95rem',
                    transition: 'background-color 0.15s ease, transform 0.15s ease',
                  }}
                >
                  {cancelLabel ?? t('common.cancel', 'Cancelar')}
                </button>
                <button
                  type="button"
                  onClick={onConfirm}
                  className="hover-lift active:scale-[0.96]"
                  style={{
                    flex: 1,
                    minHeight: '44px',
                    justifyContent: 'center',
                    padding: '0.9rem 1rem',
                    background: currentTheme.primary,
                    color: currentTheme.text,
                    borderRadius: '16px',
                    border: 'none',
                    fontWeight: '800',
                    cursor: 'pointer',
                    fontSize: '0.95rem',
                    boxShadow: `0 8px 20px ${currentTheme.glow}`,
                    transition: 'filter 0.15s ease, transform 0.15s ease',
                  }}
                >
                  {confirmLabel ?? t('common.confirm', 'Confirmar')}
                </button>
              </div>
            </div>
          </m.dialog>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

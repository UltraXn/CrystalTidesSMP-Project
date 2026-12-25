import { useEffect, useRef } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDanger?: boolean;
}

export default function ConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText,
  isDanger = false,
  isLoading = false,
}: ConfirmationModalProps & { isLoading?: boolean }) {
  const { t } = useTranslation();
  const resolvedConfirmText = confirmText ?? t('common.confirm', 'Confirmar');
  const resolvedCancelText = cancelText ?? t('common.cancel', 'Cancelar');
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <m.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="modal-overlay"
        data-testid="confirmation-modal-overlay"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.8)',
          backdropFilter: 'blur(5px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 2000,
          overscrollBehavior: 'contain',
        }}
      >
        <button
          type="button"
          aria-label={t('common.dismiss_backdrop', 'Descartar fondo del diálogo')}
          tabIndex={-1}
          disabled={isLoading}
          onClick={isLoading ? undefined : onClose}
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
          data-testid="confirmation-modal-container"
          aria-labelledby="confirmation-modal-title"
          aria-describedby="confirmation-modal-message"
          initial={{ scale: 0.9, y: 20, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.9, y: 20, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 25 }}
          style={{
            position: 'relative',
            zIndex: 1,
            background: 'linear-gradient(145deg, #1a1a20, #0d0d10)',
            padding: '2rem',
            borderRadius: '20px',
            maxWidth: '450px',
            width: '90%',
            textAlign: 'center',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 30px rgba(109, 165, 192, 0.1)',
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: '60px',
              height: '60px',
              background: isDanger ? 'rgba(220, 38, 38, 0.14)' : 'rgba(241, 196, 15, 0.14)',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1.5rem auto',
              opacity: isLoading ? 0.65 : 1,
            }}
          >
            {isLoading ? (
              <div
                className="spinner-border"
                style={{
                  width: '30px',
                  height: '30px',
                  border: `3px solid ${isDanger ? '#dc2626' : '#f1c40f'}`,
                  borderTopColor: 'transparent',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                }}
              />
            ) : (
              <AlertTriangle
                size={30}
                color={isDanger ? '#f87171' : '#facc15'}
                aria-hidden="true"
              />
            )}
          </div>

          <h2
            id="confirmation-modal-title"
            data-testid="confirmation-modal-title"
            style={{
              fontSize: '1.5rem',
              marginBottom: '1rem',
              color: '#fff',
              fontWeight: '700',
            }}
          >
            {title}
          </h2>

          <p
            id="confirmation-modal-message"
            data-testid="confirmation-modal-message"
            style={{ color: '#d4d4d8', lineHeight: '1.6', marginBottom: '2rem', fontSize: '1rem' }}
          >
            {message}
          </p>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
            <button
              type="button"
              data-testid="confirmation-modal-cancel"
              onClick={onClose}
              disabled={isLoading}
              className="hover:border-white/60 hover:bg-white/5 active:scale-[0.96]"
              style={{
                background: 'transparent',
                border: '1px solid #71717a',
                color: isLoading ? '#a1a1aa' : '#e4e4e7',
                minHeight: '44px',
                padding: '0.75rem 1.5rem',
                borderRadius: '8px',
                cursor: isLoading ? 'not-allowed' : 'pointer',
                fontSize: '0.9rem',
                fontWeight: 600,
                transition: 'color 0.2s, background-color 0.2s, border-color 0.2s, transform 0.15s',
              }}
            >
              {resolvedCancelText}
            </button>
            <button
              type="button"
              data-testid="confirmation-modal-confirm"
              onClick={onConfirm}
              disabled={isLoading}
              className="hover:brightness-110 active:scale-[0.96]"
              style={{
                background: isDanger ? '#dc2626' : 'var(--accent)',
                border: 'none',
                color: isDanger ? '#fff' : '#000',
                minHeight: '44px',
                padding: '0.75rem 1.5rem',
                borderRadius: '8px',
                cursor: isLoading ? 'not-allowed' : 'pointer',
                fontSize: '0.9rem',
                fontWeight: 'bold',
                opacity: isLoading ? 0.75 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                transition: 'filter 0.2s, transform 0.15s, opacity 0.2s',
              }}
            >
              {isLoading ? t('common.processing', 'Procesando...') : resolvedConfirmText}
            </button>
          </div>
        </m.dialog>
      </m.div>
    </AnimatePresence>
  );
}

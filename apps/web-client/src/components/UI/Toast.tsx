import { m, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

export type ToastType = 'success' | 'error' | 'info';

interface ToastProps {
  message: string;
  type?: ToastType;
  isVisible: boolean;
  onClose: () => void;
  duration?: number;
}

export default function Toast({
  message,
  type = 'info',
  isVisible,
  onClose,
  duration = 3000,
}: Readonly<ToastProps>) {
  const { t } = useTranslation();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isVisible) return;
    const timer = setTimeout(() => {
      onCloseRef.current();
    }, duration);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isVisible, duration]);

  const getIcon = () => {
    switch (type) {
      case 'success':
        return <CheckCircle2 size={20} aria-hidden="true" />;
      case 'error':
        return <AlertCircle size={20} aria-hidden="true" />;
      default:
        return <Info size={20} aria-hidden="true" />;
    }
  };

  const getColors = () => {
    switch (type) {
      case 'success':
        return { bg: 'rgba(16, 185, 129, 0.9)', border: '#10B981', text: '#fff' };
      case 'error':
        return { bg: 'rgba(239, 68, 68, 0.9)', border: '#EF4444', text: '#fff' };
      default:
        return { bg: 'rgba(59, 130, 246, 0.9)', border: '#3B82F6', text: '#fff' };
    }
  };

  const colors = getColors();

  return (
    <AnimatePresence>
      {isVisible && (
        <m.div
          role="alert"
          initial={{ opacity: 0, y: -50, x: '-50%' }}
          animate={{ opacity: 1, y: 0, x: '-50%' }}
          exit={{ opacity: 0, y: -20, x: '-50%' }}
          transition={{ duration: 0.3, type: 'spring' }}
          style={{
            position: 'fixed',
            top: '100px', // Below navbar
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 10000,
            background: '#1a1a2e',
            border: `1px solid ${colors.border}`,
            boxShadow: `0 4px 20px -2px ${colors.bg}`,
            borderRadius: '12px',
            padding: '0.85rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            minWidth: 'min(300px, calc(100vw - 2rem))',
            maxWidth: 'calc(100vw - 2rem)',
            backdropFilter: 'blur(10px)',
          }}
        >
          <div style={{ color: colors.border }}>{getIcon()}</div>
          <p style={{ margin: 0, color: '#fff', fontSize: '0.95rem', fontWeight: 500, flex: 1 }}>
            {message}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close_notification', 'Cerrar notificación')}
            className="active:scale-[0.96]"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#d4d4d8',
              cursor: 'pointer',
              minWidth: '44px',
              minHeight: '44px',
              padding: '4px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '8px',
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </m.div>
      )}
    </AnimatePresence>
  );
}

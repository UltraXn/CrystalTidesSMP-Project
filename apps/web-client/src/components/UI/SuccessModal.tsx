import { useEffect } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface SuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
  buttonText?: string;
  onAction?: () => void;
}

export default function SuccessModal({
  isOpen,
  onClose,
  title,
  message,
  buttonText,
  onAction,
}: Readonly<SuccessModalProps>) {
  const { t } = useTranslation();
  const resolvedButtonText = buttonText ?? t('common.accept', 'Aceptar');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <m.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="modal-overlay"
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
          aria-labelledby="success-modal-title"
          initial={{ scale: 0.9, y: 20, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.9, y: 20, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 25 }}
          style={{
            position: 'relative',
            zIndex: 1,
            background: 'linear-gradient(145deg, #1a1a20, #0d0d10)',
            padding: '2.5rem',
            borderRadius: '20px',
            maxWidth: '450px',
            width: '90%',
            textAlign: 'center',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 30px rgba(137, 217, 209, 0.1)',
          }}
        >
          <div style={{ marginBottom: '1.5rem', position: 'relative', display: 'inline-block' }}>
            <img
              src="/images/ui/logo.webp"
              alt="CrystalTides"
              width={80}
              height={80}
              style={{
                width: '80px',
                height: 'auto',
                filter: 'drop-shadow(0 0 10px rgba(137, 217, 209, 0.5))',
              }}
            />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                bottom: '-5px',
                right: '-5px',
                background: '#168C80',
                borderRadius: '50%',
                padding: '5px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 6px rgba(0,0,0,0.3)',
              }}
            >
              <CheckCircle2 color="white" size={16} aria-hidden="true" />
            </div>
          </div>

          <h2
            id="success-modal-title"
            style={{
              fontSize: '1.8rem',
              marginBottom: '1rem',
              color: '#ffffff',
              fontWeight: '800',
            }}
          >
            {title}
          </h2>

          <p
            style={{ color: '#d4d4d8', lineHeight: '1.6', marginBottom: '2rem', fontSize: '1.05rem' }}
          >
            {message}
          </p>

          <button
            type="button"
            onClick={onAction || onClose}
            className="btn-submit active:scale-[0.96]"
            style={{
              margin: 0,
              minHeight: '44px',
              padding: '0.85rem 1.75rem',
              cursor: 'pointer',
              borderRadius: '10px',
              fontWeight: 700,
              transition: 'filter 0.15s ease, transform 0.15s ease',
            }}
          >
            {resolvedButtonText}
          </button>
        </m.dialog>
      </m.div>
    </AnimatePresence>
  );
}

import { useState, useEffect, useCallback } from 'react';
import { m, AnimatePresence } from 'framer-motion';

const MotionDiv = m.div;
const MotionDialog = m.dialog;
import { ArrowRight, ArrowLeft, X, Keyboard, User, Bell, Check, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router';

export default function Tutorial({ forceOpen = false }: Readonly<{ forceOpen?: boolean }>) {
  const { t, i18n } = useTranslation();
  const { user, loading } = useAuth();
  const [isOpen, setIsOpen] = useState(forceOpen);
  const [step, setStep] = useState(0);
  const navigate = useNavigate();

  const handleClose = useCallback(() => {
    setIsOpen(false);
    sessionStorage.setItem('tutorial_dismissed', 'true');
  }, []);

  useEffect(() => {
    if (forceOpen) {
      setIsOpen(true);
      return;
    }
    if (sessionStorage.getItem('tutorial_dismissed') === 'true') {
      return;
    }
    if (!loading && !user) {
      const timer = setTimeout(() => setIsOpen(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [user, loading, forceOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose]);

  const nextStep = () => {
    setStep((prev) => prev + 1);
  };

  const prevStep = () => {
    if (step > 0) {
      setStep((prev) => prev - 1);
    }
  };

  const changeLanguage = (lang: string) => {
    i18n.changeLanguage(lang);
  };

  const handleRegister = () => {
    setIsOpen(false);
    navigate('/register');
  };

  const STEPS = [
    {
      title: t('tutorial.step1_title'),
      content: t('tutorial.step1_content'),
      icon: (
        <img
          src="/images/ui/logo.webp"
          alt="Logo"
          style={{ width: '80px', marginBottom: '1rem' }}
        />
      ),
      action: t('tutorial.step1_action'),
    },
    {
      title: t('tutorial.step2_title'),
      content: t('tutorial.step2_content'),
      icon: <Keyboard size={50} color="var(--accent)" aria-hidden="true" />,
      action: t('tutorial.step2_action'),
    },
    {
      title: t('tutorial.step3_title'),
      content: t('tutorial.step3_content'),
      icon: <User size={50} color="#60a5fa" aria-hidden="true" />,
      action: t('tutorial.step3_action'),
    },
    {
      title: t('tutorial.step4_title'),
      content: t('tutorial.step4_content'),
      icon: <Bell size={50} color="#facc15" aria-hidden="true" />,
      action: t('tutorial.step4_action'),
    },
    {
      title: t('tutorial.step5_title'),
      content: t('tutorial.step5_content'),
      icon: <Check size={50} color="#4ade80" aria-hidden="true" />,
      action: t('tutorial.step5_action'),
    },
  ];

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            width: '100%',
            height: '100%',
            background: 'rgba(0,0,0,0.8)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backdropFilter: 'blur(8px)',
          }}
        >
          <button
            type="button"
            aria-label={t('common.dismiss_backdrop', 'Descartar fondo del diálogo')}
            tabIndex={-1}
            onClick={handleClose}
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
          <MotionDialog
            open
            aria-modal="true"
            aria-labelledby="tutorial-dialog-title"
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            transition={{ duration: 0.3 }}
            style={{
              background: '#1a1a2e',
              border: '1px solid var(--accent)',
              borderRadius: '20px',
              width: '450px',
              maxWidth: '90%',
              padding: '2.5rem',
              textAlign: 'center',
              position: 'relative',
              zIndex: 1,
              boxShadow: '0 0 50px rgba(0,255,255,0.2)',
            }}
          >
            {/* Language Toggles */}
            <div
              style={{
                position: 'absolute',
                top: '12px',
                left: '12px',
                display: 'flex',
                gap: '8px',
              }}
            >
              <button
                type="button"
                onClick={() => changeLanguage('es')}
                aria-label={t('common.change_language_es', 'Cambiar idioma a Español')}
                aria-pressed={i18n.language === 'es'}
                className="active:scale-[0.96]"
                style={{
                  background: i18n.language === 'es' ? 'var(--accent)' : 'transparent',
                  color: i18n.language === 'es' ? '#000' : '#d4d4d8',
                  border: '1px solid var(--accent)',
                  borderRadius: '8px',
                  minWidth: '40px',
                  minHeight: '40px',
                  padding: '4px 10px',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  fontWeight: 'bold',
                  transition: 'color 0.2s, background-color 0.2s, border-color 0.2s, transform 0.15s',
                }}
              >
                ES
              </button>
              <button
                type="button"
                onClick={() => changeLanguage('en')}
                aria-label={t('common.change_language_en', 'Change language to English')}
                aria-pressed={i18n.language === 'en'}
                className="active:scale-[0.96]"
                style={{
                  background: i18n.language === 'en' ? 'var(--accent)' : 'transparent',
                  color: i18n.language === 'en' ? '#000' : '#d4d4d8',
                  border: '1px solid var(--accent)',
                  borderRadius: '8px',
                  minWidth: '40px',
                  minHeight: '40px',
                  padding: '4px 10px',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  fontWeight: 'bold',
                  transition: 'color 0.2s, background-color 0.2s, border-color 0.2s, transform 0.15s',
                }}
              >
                EN
              </button>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={handleClose}
              aria-label={t('tutorial.close_aria', 'Cerrar tutorial')}
              className="hover:bg-white/10 active:scale-[0.96]"
              style={{
                position: 'absolute',
                top: '12px',
                right: '12px',
                background: 'transparent',
                border: 'none',
                color: '#d4d4d8',
                cursor: 'pointer',
                minWidth: '44px',
                minHeight: '44px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '10px',
                fontSize: '1.2rem',
              }}
            >
              <X size={20} aria-hidden="true" />
            </button>

            {/* Progress Dots */}
            <div
              aria-hidden="true"
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: '8px',
                marginBottom: '2rem',
                marginTop: '1.5rem',
              }}
            >
              {STEPS.map((stepItem, i) => (
                <div
                  key={stepItem.title}
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    background: i === step ? 'var(--accent)' : '#52525b',
                    transition: 'background-color 0.3s',
                  }}
                />
              ))}
            </div>

            {/* Content */}
            <AnimatePresence mode="wait">
              <MotionDiv
                key={step}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                <div
                  style={{
                    marginBottom: '1.5rem',
                    height: '80px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {STEPS[step].icon}
                </div>
                <h2
                  id="tutorial-dialog-title"
                  style={{ marginBottom: '1rem', color: '#fff', fontSize: '1.8rem' }}
                >
                  {STEPS[step].title}
                </h2>
                <p
                  style={{
                    color: '#d4d4d8',
                    lineHeight: '1.6',
                    marginBottom: '2.5rem',
                    minHeight: '60px',
                  }}
                >
                  {STEPS[step].content}
                </p>
              </MotionDiv>
            </AnimatePresence>

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '1rem', flexDirection: 'column' }}>
              <div style={{ display: 'flex', gap: '1rem', width: '100%' }}>
                {step > 0 && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={prevStep}
                    style={{
                      padding: '0.8rem',
                      minHeight: '44px',
                      fontSize: '0.95rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      background: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.28)',
                      color: '#fff',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      flex: 1,
                      fontWeight: '600',
                      transition:
                        'color 0.2s, background-color 0.2s, border-color 0.2s, transform 0.15s',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                    }}
                  >
                    <ArrowLeft size={14} aria-hidden="true" /> {t('tutorial.back')}
                  </button>
                )}

                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    if (step < STEPS.length - 1) {
                      nextStep();
                    } else {
                      handleClose();
                    }
                  }}
                  style={{
                    padding: '0.8rem',
                    minHeight: '44px',
                    fontSize: '0.95rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.8rem',
                    flex: 2,
                    borderRadius: '8px',
                    fontWeight: '800',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
                  }}
                >
                  {STEPS[step].action} <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>

              {step === STEPS.length - 1 && (
                <button
                  type="button"
                  onClick={handleRegister}
                  className="active:scale-[0.96]"
                  style={{
                    background: 'transparent',
                    border: '1px solid var(--accent)',
                    color: 'var(--accent)',
                    minHeight: '44px',
                    padding: '0.8rem',
                    borderRadius: 'var(--radius)',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    marginTop: '0.5rem',
                    transition: 'background-color 0.2s, transform 0.15s',
                  }}
                >
                  <UserPlus size={16} aria-hidden="true" /> {t('navbar.register', 'Registrarse')}
                </button>
              )}
            </div>
          </MotionDialog>
        </div>
      )}
    </AnimatePresence>
  );
}

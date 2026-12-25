import { useState, useEffect, useCallback } from 'react';
import { m, AnimatePresence } from 'framer-motion';

const MotionDiv = m.div;
const MotionDialog = m.dialog;
import { ArrowRight, ArrowLeft, X, Keyboard, User, Bell, Check, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { ACTION_OUTLINE, ACTION_PRIMARY, EYEBROW } from '../Layout/pageStyles';
import AccentTitle from './AccentTitle';
import { useNavigate } from 'react-router';

const LANGUAGES = [
  { code: 'es', ariaKey: 'common.change_language_es', ariaLabel: 'Cambiar idioma a Español' },
  { code: 'en', ariaKey: 'common.change_language_en', ariaLabel: 'Change language to English' },
] as const;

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
      accent: t('tutorial.step1_accent'),
      content: t('tutorial.step1_content'),
      icon: (
        <img src="/images/ui/logo.webp" alt="" width={72} height={72} className="w-18 h-auto" />
      ),
      action: t('tutorial.step1_action'),
    },
    {
      title: t('tutorial.step2_title'),
      accent: t('tutorial.step2_accent'),
      content: t('tutorial.step2_content'),
      icon: <Keyboard size={48} strokeWidth={1.5} color="var(--accent)" aria-hidden="true" />,
      action: t('tutorial.step2_action'),
    },
    {
      title: t('tutorial.step3_title'),
      accent: t('tutorial.step3_accent'),
      content: t('tutorial.step3_content'),
      icon: <User size={48} strokeWidth={1.5} color="var(--accent)" aria-hidden="true" />,
      action: t('tutorial.step3_action'),
    },
    {
      title: t('tutorial.step4_title'),
      accent: t('tutorial.step4_accent'),
      content: t('tutorial.step4_content'),
      icon: <Bell size={48} strokeWidth={1.5} color="var(--accent)" aria-hidden="true" />,
      action: t('tutorial.step4_action'),
    },
    {
      title: t('tutorial.step5_title'),
      accent: t('tutorial.step5_accent'),
      content: t('tutorial.step5_content'),
      icon: <Check size={48} strokeWidth={1.5} color="var(--accent)" aria-hidden="true" />,
      action: t('tutorial.step5_action'),
    },
  ];

  if (!isOpen) return null;

  const isLastStep = step === STEPS.length - 1;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
          <button
            type="button"
            aria-label={t('common.dismiss_backdrop', 'Descartar fondo del diálogo')}
            tabIndex={-1}
            onClick={handleClose}
            className="fixed inset-0 size-full cursor-default border-0 bg-transparent p-0"
          />
          <MotionDialog
            open
            aria-modal="true"
            aria-labelledby="tutorial-dialog-title"
            initial={{ scale: 0.96, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 16 }}
            transition={{ duration: 0.25 }}
            className="z-1 max-w-130 border-white/12 relative m-auto w-full rounded-3xl border bg-[#0a0c11] p-6 text-left text-white sm:p-10"
          >
            <div className="flex items-center justify-between">
              <div className="flex gap-1">
                {LANGUAGES.map(({ code, ariaKey, ariaLabel }) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => changeLanguage(code)}
                    aria-label={t(ariaKey, ariaLabel)}
                    aria-pressed={i18n.language === code}
                    className={`${EYEBROW} focus-visible:outline-(--accent) flex size-11 cursor-pointer items-center justify-center rounded-lg underline-offset-8 transition-colors focus-visible:outline-2 ${
                      i18n.language === code
                        ? 'text-(--accent) underline decoration-2'
                        : 'text-gray-300 hover:text-white'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label={t('tutorial.close_aria', 'Cerrar tutorial')}
                className="focus-visible:outline-(--accent) -mr-3 flex size-11 cursor-pointer items-center justify-center rounded-lg text-gray-300 transition-colors hover:text-white focus-visible:outline-2"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div aria-hidden="true" className="mb-10 mt-3 flex items-center gap-1.5">
              {STEPS.map((stepItem, i) => (
                <div
                  key={stepItem.title}
                  className={`h-0.5 flex-1 rounded-full transition-colors ${i <= step ? 'bg-(--accent)' : 'bg-white/15'}`}
                />
              ))}
              <span className="ml-2.5 text-xs tabular-nums text-gray-400">
                {step + 1} / {STEPS.length}
              </span>
            </div>

            <AnimatePresence mode="wait">
              <MotionDiv
                key={step}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                <div className="h-18 flex items-center">{STEPS[step].icon}</div>
                <h2
                  id="tutorial-dialog-title"
                  className="[&_em]:text-(--accent) mt-7 text-[clamp(1.875rem,1.5rem+1.6vw,2.75rem)]/[1.05] font-extrabold tracking-[-0.03em]"
                >
                  <AccentTitle title={STEPS[step].title} accent={STEPS[step].accent} />
                </h2>
                <p className="mb-8 mt-4 min-h-14 text-pretty text-base/relaxed text-gray-200">
                  {STEPS[step].content}
                </p>
              </MotionDiv>
            </AnimatePresence>

            <div className="flex gap-3">
              {step > 0 && (
                <button type="button" onClick={prevStep} className={ACTION_OUTLINE}>
                  <ArrowLeft size={16} aria-hidden="true" /> {t('tutorial.back')}
                </button>
              )}
              <button
                type="button"
                onClick={isLastStep ? handleClose : nextStep}
                className={`${ACTION_PRIMARY} justify-between! flex-1`}
              >
                {STEPS[step].action} <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
            {isLastStep && (
              <button
                type="button"
                onClick={handleRegister}
                className={`${ACTION_OUTLINE} justify-between! mt-3 w-full`}
              >
                {t('navbar.register', 'Registrarse')} <UserPlus size={16} aria-hidden="true" />
              </button>
            )}
          </MotionDialog>
        </div>
      )}
    </AnimatePresence>
  );
}

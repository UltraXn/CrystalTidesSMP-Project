import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import AuthLayout from '../components/Auth/AuthLayout';
import { AuthAlert, PasswordField } from '../components/Auth/AuthFields';
import { ACTION_PRIMARY, NOTICE, TEXT_LINK } from '../components/Layout/pageStyles';
import { useSEO } from '../hooks/useSEO';
import { supabase } from '../services/supabaseClient';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

function validateResetPasswords(
  password: string,
  confirmPassword: string,
  t: TFunction,
): string | null {
  if (password.length < 8) {
    return t('reset_password.short_password', 'La contraseña debe tener al menos 8 caracteres.');
  }
  // eslint-disable-next-line security/detect-possible-timing-attacks -- Client-side password confirmation equality check
  if (password !== confirmPassword) {
    return t('reset_password.password_mismatch', 'Las contraseñas no coinciden.');
  }
  return null;
}

export default function ResetPassword() {
  const { t } = useTranslation();
  useSEO({
    title: `${t('reset_password.title', 'Restablecer Contraseña')} | CrystalTides SMP`,
    noindex: true,
  });
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let ignore = false;
    // Verify if session exists or if we arrived via recovery hash
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!ignore && !session) {
        setStatus('error');
        setMessage(
          t(
            'reset_password.no_session',
            'El enlace de recuperación es inválido o ha expirado. Por favor solicita uno nuevo.',
          ),
        );
      }
    });
    return () => {
      ignore = true;
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, [t]);

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    const validationError = validateResetPasswords(password, confirmPassword, t);
    if (validationError) {
      setStatus('error');
      setMessage(validationError);
      return;
    }

    setStatus('loading');
    setMessage('');

    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      setStatus('success');
      setMessage(
        t('reset_password.success', '¡Contraseña restablecida exitosamente! Redirigiendo...'),
      );
      redirectTimerRef.current = setTimeout(() => {
        navigate('/login');
      }, 2500);
    } catch (err: unknown) {
      console.error(err);
      setStatus('error');
      const errObj = err as { message?: string };
      setMessage(
        errObj.message ?? t('reset_password.generic_error', 'Error al restablecer la contraseña.'),
      );
    }
  };

  const hasError = status === 'error';
  const isLoading = status === 'loading';
  const describedByError = hasError ? 'reset-password-error' : undefined;

  return (
    <AuthLayout
      title={t('reset_password.title', 'Nueva Contraseña')}
      accent={t('reset_password.title_accent')}
      subtitle={t('reset_password.subtitle', 'Introduce tu nueva clave de acceso')}
    >
      {status === 'success' ? (
        <output
          aria-live="polite"
          className={`${NOTICE} flex items-center gap-3 border-emerald-400/60 text-base text-emerald-100`}
        >
          <CheckCircle2 className="size-6 shrink-0 text-emerald-400" aria-hidden="true" />
          {message}
        </output>
      ) : (
        <form className="space-y-7" onSubmit={handleSubmit}>
          {hasError && <AuthAlert id="reset-password-error">{message}</AuthAlert>}
          <PasswordField
            id="reset-new-password"
            label={t('reset_password.new_password_label', 'Nueva Contraseña')}
            autoComplete="new-password"
            minLength={8}
            aria-invalid={hasError}
            aria-describedby={describedByError}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading}
          />
          <PasswordField
            id="reset-confirm-password"
            label={t('register.confirm_password_label', 'Confirmar Contraseña')}
            autoComplete="new-password"
            minLength={8}
            aria-invalid={hasError}
            aria-describedby={describedByError}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={isLoading}
            className={`${ACTION_PRIMARY} justify-between! w-full`}
          >
            {isLoading
              ? t('reset_password.saving', 'Guardando...')
              : t('reset_password.submit', 'Actualizar Contraseña')}
            <ArrowRight className="size-4.5" aria-hidden="true" />
          </button>
        </form>
      )}

      <Link to="/login" className={`${TEXT_LINK} mt-6`}>
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t('forgot_password.back_sign_in', 'Volver al Iniciar Sesión')}
      </Link>
    </AuthLayout>
  );
}

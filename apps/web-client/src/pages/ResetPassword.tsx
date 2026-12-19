import { useState, useEffect, useRef } from 'react';
import { Lock, ArrowLeft, CheckCircle, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { supabase } from '../services/supabaseClient';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

const INPUT_CLASS =
  'focus:border-(--accent) focus-visible:outline-(--accent) min-h-11 w-full rounded-2xl border border-white/25 bg-black/45 px-4 py-3 text-sm text-white placeholder:text-gray-400 transition-[border-color,background-color,box-shadow] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60 user-invalid:border-rose-400 user-valid:border-emerald-400/60';

function validateResetPasswords(password: string, confirmPassword: string, t: TFunction): string | null {
  if (password.length < 8) {
    return t('reset_password.short_password', 'La contraseña debe tener al menos 8 caracteres.');
  }
  // eslint-disable-next-line security/detect-possible-timing-attacks -- Client-side password confirmation equality check
  if (password !== confirmPassword) {
    return t('reset_password.password_mismatch', 'Las contraseñas no coinciden.');
  }
  return null;
}

function ResetPasswordSuccess({ message, backLabel }: Readonly<{ message: string; backLabel: string }>) {
  return (
    <output
      aria-live="polite"
      className="block space-y-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/15 p-5 text-center text-xs font-bold text-emerald-200"
    >
      <CheckCircle className="mx-auto size-8 text-emerald-300" aria-hidden="true" />
      <p>{message}</p>
      <Link
        to="/login"
        className="bg-(--accent) focus-visible:outline-(--accent) inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-black uppercase tracking-widest text-black transition-[transform,background-color] hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
      >
        {backLabel}
      </Link>
    </output>
  );
}

export default function ResetPassword() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
  const inputType = showPassword ? 'text' : 'password';
  const describedByError = hasError ? 'reset-password-error' : undefined;

  return (
    <div className="relative z-10 flex min-h-[calc(100dvh-80px)] w-full items-center justify-center px-4 pb-20 pt-32">
      <div className="-translate-1/2 bg-(--accent)/10 pointer-events-none absolute left-1/2 top-1/2 size-96 rounded-full blur-3xl" />

      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-white/5 p-8 text-left shadow-2xl backdrop-blur-2xl">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-black uppercase tracking-tight text-white">
            {t('reset_password.title', 'Nueva Contraseña')}
          </h1>
          <p className="mt-1.5 text-sm font-medium text-gray-300">
            {t('reset_password.subtitle', 'Introduce tu nueva clave de acceso')}
          </p>
        </div>

        {status === 'success' ? (
          <ResetPasswordSuccess
            message={message}
            backLabel={t('forgot_password.back_to_login', 'Volver al Login')}
          />
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit}>
            {hasError && (
              <div
                id="reset-password-error"
                role="alert"
                className="flex items-center justify-center gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/15 p-3.5 text-center text-xs font-bold text-rose-200"
              >
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>{message}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="reset-new-password"
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-200"
              >
                <Lock className="text-(--accent) size-4" aria-hidden="true" />{' '}
                {t('reset_password.new_password_label', 'Nueva Contraseña')}
              </label>
              <div className="relative">
                <input
                  id="reset-new-password"
                  type={inputType}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  required
                  minLength={8}
                  aria-invalid={hasError}
                  aria-describedby={describedByError}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  className={`${INPUT_CLASS} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="focus-visible:outline-(--accent) absolute right-1.5 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl text-gray-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1"
                  aria-label={
                    showPassword
                      ? t('auth.hide_key', 'Ocultar contraseña')
                      : t('auth.show_key', 'Mostrar contraseña')
                  }
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reset-confirm-password"
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-200"
              >
                <Lock className="text-(--accent) size-4" aria-hidden="true" />{' '}
                {t('register.confirm_password_label', 'Confirmar Contraseña')}
              </label>
              <input
                id="reset-confirm-password"
                type={inputType}
                autoComplete="new-password"
                placeholder="••••••••"
                required
                minLength={8}
                aria-invalid={hasError}
                aria-describedby={describedByError}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isLoading}
                className={INPUT_CLASS}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="bg-(--accent) focus-visible:outline-(--accent) mt-4 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-3.5 font-black uppercase tracking-widest text-black shadow-xl transition-[transform,background-color,opacity] hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading
                ? t('reset_password.saving', 'Guardando...')
                : t('reset_password.submit', 'Actualizar Contraseña')}
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-white/15 pt-6 text-center">
          <Link
            to="/login"
            className="focus-visible:outline-(--accent) inline-flex min-h-11 items-center gap-1.5 px-2 text-xs text-gray-300 underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />{' '}
            {t('forgot_password.back_sign_in', 'Volver al Iniciar Sesión')}
          </Link>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Mail, ArrowLeft, Send, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { supabase } from '../services/supabaseClient';

export default function ForgotPassword() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    setStatus('loading');
    setMessage('');

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) throw error;

      setStatus('success');
      setMessage(
        t(
          'forgot_password.success',
          'Te hemos enviado un correo con instrucciones para restablecer tu contraseña.',
        ),
      );
    } catch (err: unknown) {
      console.error(err);
      setStatus('error');
      const errObj = err as { message?: string };
      setMessage(
        errObj.message ??
          t('forgot_password.error_generic', 'Ocurrió un error al intentar enviar el correo.'),
      );
    }
  };

  const hasError = status === 'error';

  return (
    <div className="relative z-10 flex min-h-[calc(100dvh-80px)] w-full items-center justify-center px-4 pb-20 pt-32">
      {/* Ambient Background Glow */}
      <div className="-translate-1/2 bg-(--accent)/10 pointer-events-none absolute left-1/2 top-1/2 size-96 rounded-full blur-3xl" />

      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-white/5 p-8 text-left shadow-2xl backdrop-blur-2xl">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-black uppercase tracking-tight text-white">
            {t('forgot_password.title', 'Recuperar Contraseña')}
          </h1>
          <p className="mt-1.5 text-sm font-medium text-gray-300">
            {t(
              'forgot_password.subtitle',
              'Introduce tu correo para recibir un enlace de recuperación.',
            )}
          </p>
        </div>

        {status === 'success' ? (
          <output
            aria-live="polite"
            className="block space-y-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/15 p-5 text-center text-xs font-bold text-emerald-200"
          >
            <CheckCircle2 className="mx-auto size-7 text-emerald-300" aria-hidden="true" />
            <p>{message}</p>
            <Link
              to="/login"
              className="bg-(--accent) focus-visible:outline-(--accent) inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-black uppercase tracking-widest text-black transition-[transform,background-color] hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
            >
              {t('forgot_password.back_to_login', 'Volver al Login')}
            </Link>
          </output>
        ) : (
          <form className="space-y-5" onSubmit={handleSubmit}>
            {hasError && (
              <div
                id="forgot-password-error"
                role="alert"
                className="flex items-center justify-center gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/15 p-3.5 text-center text-xs font-bold text-rose-200"
              >
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>{message}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="forgot-password-email"
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-200"
              >
                <Mail className="text-(--accent) size-4" aria-hidden="true" />{' '}
                {t('login.email_label', 'Correo Electrónico')}
              </label>
              <input
                id="forgot-password-email"
                type="email"
                autoComplete="email"
                placeholder={t('login.email_placeholder', 'correo@ejemplo.com')}
                required
                aria-invalid={hasError}
                aria-describedby={hasError ? 'forgot-password-error' : undefined}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={status === 'loading'}
                className="focus:border-(--accent) focus-visible:outline-(--accent) min-h-11 w-full rounded-2xl border border-white/25 bg-black/45 px-4 py-3 text-sm text-white placeholder:text-gray-400 transition-[border-color,background-color,box-shadow] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60 user-invalid:border-rose-400 user-valid:border-emerald-400/60"
              />
            </div>

            <button
              type="submit"
              disabled={status === 'loading'}
              className="bg-(--accent) focus-visible:outline-(--accent) flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-3.5 font-black uppercase tracking-widest text-black shadow-xl transition-[transform,background-color,opacity] hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {status === 'loading' ? (
                <span>{t('forgot_password.sending', 'Enviando...')}</span>
              ) : (
                <>
                  <Send className="size-4" aria-hidden="true" />
                  <span>{t('forgot_password.submit', 'Enviar Enlace')}</span>
                </>
              )}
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

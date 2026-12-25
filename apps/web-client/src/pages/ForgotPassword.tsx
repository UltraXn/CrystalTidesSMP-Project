import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Mail, Send } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import AuthLayout from '../components/Auth/AuthLayout';
import { AuthAlert, AuthField } from '../components/Auth/AuthFields';
import { ACTION_PRIMARY, NOTICE, TEXT_LINK } from '../components/Layout/pageStyles';
import { useSEO } from '../hooks/useSEO';
import { supabase } from '../services/supabaseClient';

export default function ForgotPassword() {
  const { t } = useTranslation();
  useSEO({
    title: `${t('forgot_password.title', 'Recuperar Contraseña')} | CrystalTides SMP`,
    noindex: true,
  });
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
    <AuthLayout
      title={t('forgot_password.title', 'Recuperar Contraseña')}
      accent={t('forgot_password.title_accent')}
      subtitle={t(
        'forgot_password.subtitle',
        'Introduce tu correo para recibir un enlace de recuperación.',
      )}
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
          {hasError && <AuthAlert id="forgot-password-error">{message}</AuthAlert>}
          <AuthField
            id="forgot-password-email"
            label={t('login.email_label', 'Correo Electrónico')}
            icon={Mail}
            type="email"
            autoComplete="email"
            placeholder={t('login.email_placeholder', 'correo@ejemplo.com')}
            required
            aria-invalid={hasError}
            aria-describedby={hasError ? 'forgot-password-error' : undefined}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={status === 'loading'}
          />
          <button
            type="submit"
            disabled={status === 'loading'}
            className={`${ACTION_PRIMARY} justify-between! w-full`}
          >
            {status === 'loading'
              ? t('forgot_password.sending', 'Enviando...')
              : t('forgot_password.submit', 'Enviar Enlace')}
            <Send className="size-4.5" aria-hidden="true" />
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

import { useState } from 'react';
import { LogIn, Mail } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { Provider } from '@supabase/supabase-js';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginFormSchema, type LoginFormValues } from '@crystaltides/shared';
import { isSafeRedirectUrl } from '../utils/urlUtils';
import AuthLayout from '../components/Auth/AuthLayout';
import { AuthAlert, AuthField, PasswordField, SocialSignIn } from '../components/Auth/AuthFields';
import { ACTION_PRIMARY, TEXT_LINK } from '../components/Layout/pageStyles';
import { useSEO } from '../hooks/useSEO';

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

function resolveLoginError(err: unknown, t: ReturnType<typeof useTranslation>['t']): string {
  const message = extractErrorMessage(err);
  if (message === 'Invalid login credentials') {
    return t(
      'login.error_invalid_credentials',
      'Credenciales inválidas. Verifica tu correo y contraseña.',
    );
  }
  return message || t('login.error_generic', 'Error al iniciar sesión');
}

export default function Login() {
  const { t } = useTranslation();
  useSEO({
    title: t('seo.login.title'),
    description: t('seo.login.description'),
    noindex: true,
  });
  const [searchParams] = useSearchParams();
  const [generalError, setGeneralError] = useState('');

  const { login, loginWithProvider } = useAuth();
  const navigate = useNavigate();
  const rawRedirect = searchParams.get('redirect');
  const safeRedirectTarget =
    rawRedirect && rawRedirect.startsWith('/') && isSafeRedirectUrl(rawRedirect)
      ? rawRedirect
      : '/';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
  });

  const handleProviderLogin = async (provider: Provider) => {
    try {
      await loginWithProvider(provider);
    } catch (err) {
      console.error(err);
      const message = extractErrorMessage(err);
      setGeneralError(
        t('login.error_provider', 'Error al iniciar con {{provider}}: {{message}}', {
          provider,
          message,
        }),
      );
    }
  };

  const onSubmit = async (data: LoginFormValues) => {
    setGeneralError('');

    try {
      await login(data.email, data.password);
      navigate(safeRedirectTarget);
    } catch (err) {
      console.error(err);
      setGeneralError(resolveLoginError(err, t));
    }
  };

  return (
    <AuthLayout
      title={t('login.title', 'Iniciar Sesión')}
      accent={t('login.title_accent')}
      subtitle={t('login.welcome', 'Bienvenido de nuevo, aventurero')}
      backLabel={t('login.back_home', 'Volver al inicio')}
    >
      {generalError && <AuthAlert>{generalError}</AuthAlert>}

      <form className="space-y-7" onSubmit={handleSubmit(onSubmit)}>
        <AuthField
          id="login-email"
          label={t('login.email_label', 'Correo Electrónico')}
          icon={Mail}
          type="email"
          autoComplete="email"
          required
          placeholder={t('login.email_placeholder', 'correo@ejemplo.com')}
          error={errors.email?.message}
          {...register('email')}
          disabled={isSubmitting}
        />
        <div>
          <PasswordField
            id="login-password"
            label={t('login.password_label', 'Contraseña')}
            autoComplete="current-password"
            placeholder={t('login.password_placeholder', '••••••••')}
            error={errors.password?.message}
            {...register('password')}
            disabled={isSubmitting}
          />
          <div className="mt-3 text-right">
            <Link to="/forgot-password" className={`${TEXT_LINK} text-sm! font-medium!`}>
              {t('login.forgot_password', '¿Olvidaste tu contraseña?')}
            </Link>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className={`${ACTION_PRIMARY} justify-between! w-full`}
        >
          {isSubmitting
            ? t('login.loading', 'Ingresando...')
            : t('login.sign_in_verb', 'Iniciar Sesión')}
          <LogIn className="size-4.5" aria-hidden="true" />
        </button>
      </form>

      <SocialSignIn
        label={t('login.or_sign_in_with', 'O ingresa con')}
        disabled={isSubmitting}
        onSelect={handleProviderLogin}
      />

      <p className="text-[15px] text-gray-200">
        {t('login.no_account', '¿No tienes cuenta?')}{' '}
        <Link to="/register" className={`${TEXT_LINK} text-(--accent)!`}>
          {t('login.register', 'Regístrate')}
        </Link>
      </p>
    </AuthLayout>
  );
}

import { useState } from 'react';
import { Mail, Lock, LogIn, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { Provider } from '@supabase/supabase-js';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginFormSchema, type LoginFormValues } from '@crystaltides/shared';
import { isSafeRedirectUrl } from '../utils/urlUtils';
import { useSEO } from '../hooks/useSEO';

const STYLES = {
  input:
    'w-full min-h-11 px-4 py-3 bg-black/45 border border-white/25 rounded-2xl text-white placeholder:text-gray-400 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) focus:border-(--accent) [&:user-invalid]:border-rose-400 [&:user-valid]:border-emerald-400/60 transition-[border-color,background-color,box-shadow] disabled:opacity-60',
  label: 'flex items-center gap-2 text-xs font-bold text-gray-200 uppercase tracking-wider',
  fieldError: 'text-rose-300 text-xs font-bold flex items-center gap-1.5 pt-1',
  dividerLine: 'flex-1 h-px bg-white/15',
  iconSize: 'w-4 h-4 text-(--accent)',
} as const;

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

function DiscordIcon() {
  return (
    <svg className="size-4 fill-current" viewBox="0 0 640 512" aria-hidden="true">
      <path d="M524.531,69.836a1.5,1.5,0,0,0-.764-.7A485.065,485.065,0,0,0,404.081,32.03a1.816,1.816,0,0,0-1.923.91,337.461,337.461,0,0,0-14.9,30.6,447.848,447.848,0,0,0-134.426,0,309.541,309.541,0,0,0-15.135-30.6,1.89,1.89,0,0,0-1.924-.91A483.689,483.689,0,0,0,116.085,69.137a1.712,1.712,0,0,0-.788.676C39.068,183.651,18.186,294.69,28.43,404.354a2.016,2.016,0,0,0,.765,1.375A487.666,487.666,0,0,0,176.02,479.918a1.9,1.9,0,0,0,2.063-.676A348.2,348.2,0,0,0,208.12,430.4a1.86,1.86,0,0,0-1.019-2.588,321.173,321.173,0,0,1-45.868-21.853,1.885,1.885,0,0,1-.185-3.126c3.082-2.309,6.166-4.711,9.109-7.137a1.819,1.819,0,0,1,1.9-.256c96.229,43.917,200.41,43.917,295.5,0a1.812,1.812,0,0,1,1.924.233c2.944,2.426,6.027,4.851,9.132,7.16a1.884,1.884,0,0,1-.162,3.126,301.407,301.407,0,0,1-45.89,21.83,1.875,1.875,0,0,0-1,2.611,391.055,391.055,0,0,0,30.014,48.815,1.864,1.864,0,0,0,2.063.7A486.048,486.048,0,0,0,610.7,405.729a1.882,1.882,0,0,0,.765-1.352C623.729,277.594,590.8,167.234,524.531,69.836ZM222.491,337.58c-28.972,0-52.844-26.587-52.844-59.239S193.056,219.1,222.491,219.1c29.665,0,53.306,26.82,52.843,59.239C275.334,310.993,251.924,337.58,222.491,337.58Zm195.38,0c-28.971,0-52.843-26.587-52.843-59.239S388.437,219.1,417.871,219.1c29.667,0,53.307,26.82,52.844,59.239C470.715,310.993,447.538,337.58,417.871,337.58Z" />
    </svg>
  );
}

function TwitchIcon() {
  return (
    <svg className="size-4 fill-current" viewBox="0 0 512 512" aria-hidden="true">
      <path d="M80 32l-32 32v304h96v96h96l64-64h64l112-112V32H80zm56 256V80h320v192l-56 56h-88l-48 48v-48h-72v-40h-56zM280 144h48v112h-48V144zm80 0h48v112h-48V144z" />
    </svg>
  );
}

interface SocialLoginButtonProps {
  readonly provider: Provider;
  readonly label: string;
  readonly icon: React.ReactNode;
  readonly colorClasses: string;
  readonly disabled: boolean;
  readonly onClick: (provider: Provider) => void;
}

function SocialLoginButton({
  provider,
  label,
  icon,
  colorClasses,
  disabled,
  onClick,
}: Readonly<SocialLoginButtonProps>) {
  return (
    <button
      type="button"
      onClick={() => onClick(provider)}
      disabled={disabled}
      className={`flex min-h-11 items-center justify-center gap-2 rounded-2xl px-4 py-3 ${colorClasses} focus-visible:outline-(--accent) cursor-pointer text-xs font-bold text-white transition-[transform,background-color,border-color,opacity] hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function LoginHeader({ t }: Readonly<{ readonly t: ReturnType<typeof useTranslation>['t'] }>) {
  return (
    <div className="mb-8 text-center">
      <h1 className="text-3xl font-black uppercase tracking-tight text-white">
        {t('login.title', 'Iniciar Sesión')}
      </h1>
      <p className="mt-1.5 text-sm font-medium text-gray-300">
        {t('login.welcome', 'Bienvenido de nuevo, aventurero')}
      </p>
    </div>
  );
}

function LoginFooter({ t }: Readonly<{ readonly t: ReturnType<typeof useTranslation>['t'] }>) {
  return (
    <div className="space-y-2 border-t border-white/15 pt-4 text-center">
      <p className="text-xs text-gray-300">
        {t('login.no_account', '¿No tienes cuenta?')}{' '}
        <Link
          to="/register"
          className="text-(--accent) focus-visible:outline-(--accent) font-bold underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t('login.register', 'Regístrate')}
        </Link>
      </p>
      <Link
        to="/"
        className="focus-visible:outline-(--accent) inline-flex min-h-11 items-center px-2 pt-1 text-xs text-gray-300 underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        ← {t('login.back_home', 'Volver al inicio')}
      </Link>
    </div>
  );
}

export default function Login() {
  useSEO({
    title: 'Iniciar Sesión | CrystalTides SMP',
    description: 'Accede a tu cuenta de CrystalTides SMP.',
    noindex: true,
  });
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="relative z-10 flex min-h-[calc(100dvh-80px)] w-full items-start justify-center px-4 pb-16 pt-32 md:items-center">
      {/* Ambient Background Glow */}
      <div className="bg-(--accent)/10 -translate-1/2 pointer-events-none absolute left-1/2 top-1/2 size-96 rounded-full blur-3xl" />

      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-white/5 p-8 text-left shadow-2xl backdrop-blur-2xl">
        <LoginHeader t={t} />

        {generalError && (
          <div
            role="alert"
            className="mb-6 flex items-center justify-center gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/15 p-3.5 text-center text-xs font-bold text-rose-200"
          >
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>{generalError}</span>
          </div>
        )}

        <form className="space-y-5" onSubmit={handleSubmit(onSubmit)}>
          <div className="space-y-1.5">
            <label htmlFor="login-email" className={STYLES.label}>
              <Mail className={STYLES.iconSize} aria-hidden="true" />{' '}
              {t('login.email_label', 'Correo Electrónico')}
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'login-email-error' : undefined}
              placeholder={t('login.email_placeholder', 'correo@ejemplo.com')}
              className={STYLES.input}
              {...register('email')}
              disabled={isSubmitting}
            />
            {errors.email && (
              <span id="login-email-error" role="alert" className={STYLES.fieldError}>
                <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.email.message}</span>
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className={STYLES.label}>
              <Lock className={STYLES.iconSize} aria-hidden="true" />{' '}
              {t('login.password_label', 'Contraseña')}
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
                placeholder={t('login.password_placeholder', '••••••••')}
                className={`${STYLES.input} pr-12`}
                {...register('password')}
                disabled={isSubmitting}
              />
              <button
                aria-label={
                  showPassword
                    ? t('auth.hide_key', 'Ocultar contraseña')
                    : t('auth.show_key', 'Mostrar contraseña')
                }
                aria-pressed={showPassword}
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="focus-visible:outline-(--accent) absolute right-1.5 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl text-gray-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1"
              >
                {showPassword ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.password && (
              <span id="login-password-error" role="alert" className={STYLES.fieldError}>
                <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.password.message}</span>
              </span>
            )}
          </div>

          <div className="text-right">
            <Link
              to="/forgot-password"
              className="hover:text-(--accent) focus-visible:outline-(--accent) inline-flex min-h-11 items-center px-1 text-xs font-medium text-gray-300 underline-offset-4 transition-colors hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {t('login.forgot_password', '¿Olvidaste tu contraseña?')}
            </Link>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-(--accent) focus-visible:outline-(--accent) flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-3.5 font-black uppercase tracking-widest text-black shadow-xl transition-[transform,background-color,opacity] hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? (
              <span>{t('login.loading', 'Ingresando...')}</span>
            ) : (
              <>
                <LogIn className="size-4" aria-hidden="true" />
                <span>{t('login.sign_in_verb', 'Iniciar Sesión')}</span>
              </>
            )}
          </button>
        </form>

        <div className="my-6 flex items-center gap-3">
          <div className={STYLES.dividerLine} />
          <span className="text-xs font-bold uppercase tracking-wider text-gray-300">
            {t('login.or_sign_in_with', 'O ingresa con')}
          </span>
          <div className={STYLES.dividerLine} />
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3">
          <SocialLoginButton
            provider="discord"
            label="Discord"
            icon={<DiscordIcon />}
            colorClasses="bg-[#5865F2]/20 border border-[#5865F2]/40 hover:bg-[#5865F2]/40"
            disabled={isSubmitting}
            onClick={handleProviderLogin}
          />

          <SocialLoginButton
            provider="twitch"
            label="Twitch"
            icon={<TwitchIcon />}
            colorClasses="bg-[#9146FF]/20 border border-[#9146FF]/40 hover:bg-[#9146FF]/40"
            disabled={isSubmitting}
            onClick={handleProviderLogin}
          />
        </div>

        <LoginFooter t={t} />
      </div>
    </div>
  );
}

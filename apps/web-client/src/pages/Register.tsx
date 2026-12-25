import { useState } from 'react';
import { Mail, User, UserPlus } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { Provider } from '@supabase/supabase-js';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerFormSchema, type RegisterFormValues } from '@crystaltides/shared';
import AuthLayout from '../components/Auth/AuthLayout';
import { AuthAlert, AuthField, PasswordField, SocialSignIn } from '../components/Auth/AuthFields';
import { ACTION_PRIMARY, TEXT_LINK } from '../components/Layout/pageStyles';
import { useSEO } from '../hooks/useSEO';

function formatRegistrationError(
  err: unknown,
  translate: ReturnType<typeof useTranslation>['t'],
): string {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('unique constraint') || message.includes('409')) {
    return `${translate('register.user_exists', 'El usuario ya existe')} (DB)`;
  }
  return `${translate('register.error_generic', 'Error')}: ${message}`;
}

export default function Register() {
  const { t } = useTranslation();
  const [generalError, setGeneralError] = useState('');
  const { register, loginWithProvider } = useAuth();
  const navigate = useNavigate();

  useSEO({
    title: t('seo.register.title'),
    description: t('seo.register.description'),
    noindex: true,
  });

  const {
    register: registerField,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
  });

  const handleProviderLogin = async (provider: Provider) => {
    try {
      await loginWithProvider(provider);
    } catch (err) {
      console.error(err);
      const message = err instanceof Error ? err.message : String(err);
      setGeneralError(
        t('login.error_provider', 'Error al iniciar con {{provider}}: {{message}}', {
          provider,
          message,
        }),
      );
    }
  };

  const onSubmit = async (data: RegisterFormValues) => {
    setGeneralError('');

    try {
      const { user } = await register(data.email, data.password, {
        username: data.username,
        full_name: data.username,
        avatar_url: `https://ui-avatars.com/api/?name=${data.username}`,
      });

      if (user) {
        navigate('/register/success');
      }
    } catch (err) {
      console.error(err);
      setGeneralError(formatRegistrationError(err, t));
    }
  };

  return (
    <AuthLayout
      title={t('register.title', 'Crear Cuenta')}
      accent={t('register.title_accent')}
      subtitle={t('register.subtitle', 'Únete a la aventura hoy mismo')}
      backLabel={t('register.back_home', 'Volver al inicio')}
    >
      {generalError && <AuthAlert>{generalError}</AuthAlert>}

      <form className="space-y-7" onSubmit={handleSubmit(onSubmit)}>
        <AuthField
          id="register-username"
          label={t('register.username_label', 'Usuario')}
          icon={User}
          type="text"
          autoComplete="username"
          required
          minLength={3}
          maxLength={20}
          placeholder={t('register.username_placeholder', 'Tu usuario en la web')}
          error={errors.username?.message}
          {...registerField('username')}
          disabled={isSubmitting}
        />
        <AuthField
          id="register-email"
          label={t('register.email_label', 'Correo Electrónico')}
          icon={Mail}
          type="email"
          autoComplete="email"
          required
          placeholder={t('register.email_placeholder', 'correo@ejemplo.com')}
          error={errors.email?.message}
          {...registerField('email')}
          disabled={isSubmitting}
        />
        <PasswordField
          id="register-password"
          label={t('register.password_label', 'Contraseña')}
          autoComplete="new-password"
          minLength={6}
          error={errors.password?.message}
          {...registerField('password')}
          disabled={isSubmitting}
        />
        <PasswordField
          id="register-confirm-password"
          label={t('register.confirm_password_label', 'Confirmar Contraseña')}
          autoComplete="new-password"
          minLength={6}
          error={errors.confirmPassword?.message}
          {...registerField('confirmPassword')}
          disabled={isSubmitting}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className={`${ACTION_PRIMARY} justify-between! w-full`}
        >
          {isSubmitting
            ? t('register.loading', 'Creando cuenta...')
            : t('register.submit', 'Registrarse')}
          <UserPlus className="size-4.5" aria-hidden="true" />
        </button>
      </form>

      <SocialSignIn
        label={t('register.or_register_with', 'O regístrate con')}
        disabled={isSubmitting}
        onSelect={handleProviderLogin}
      />

      <p className="text-[15px] text-gray-200">
        {t('register.already_have_account', '¿Ya tienes una cuenta?')}{' '}
        <Link to="/login" className={`${TEXT_LINK} text-(--accent)!`}>
          {t('register.sign_in', 'Inicia Sesión')}
        </Link>
      </p>
    </AuthLayout>
  );
}

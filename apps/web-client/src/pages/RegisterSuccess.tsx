import { ArrowRight, Send } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import AuthLayout from '../components/Auth/AuthLayout';
import { ACTION_PRIMARY, TEXT_LINK } from '../components/Layout/pageStyles';
import { useSEO } from '../hooks/useSEO';

export default function RegisterSuccess() {
  const { t } = useTranslation();
  useSEO({
    title: `${t('register.success_title', '¡Registro Exitoso!')} | CrystalTides SMP`,
    noindex: true,
  });

  return (
    <AuthLayout
      title={t('register.success_title', '¡Registro Exitoso!')}
      accent={t('register.success_title_accent')}
    >
      <Send className="text-(--accent) size-12" strokeWidth={1.5} aria-hidden="true" />
      <p className="section-intro mb-8 mt-8">
        {t(
          'register.success_msg',
          'Tu cuenta ha sido creada. Por favor, revisa tu correo electrónico para verificar tu cuenta antes de iniciar sesión.',
        )}
      </p>
      <Link to="/login" className={`${ACTION_PRIMARY} justify-between! w-full`}>
        {t('register.go_to_login', 'Ir a Iniciar Sesión')}
        <ArrowRight className="size-4.5" aria-hidden="true" />
      </Link>
      <Link to="/" className={`${TEXT_LINK} mt-6`}>
        {t('register.back_home', 'Volver al Inicio')}
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </AuthLayout>
  );
}

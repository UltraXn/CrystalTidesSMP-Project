import { useNavigate } from 'react-router';
import { Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function RegisterSuccess() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <div className="relative z-10 flex min-h-[calc(100dvh-80px)] w-full items-center justify-center px-4 pb-16 pt-28">
      <div className="bg-(--accent)/10 -translate-1/2 pointer-events-none absolute left-1/2 top-1/2 size-96 rounded-full blur-3xl" />

      <div className="relative w-full max-w-lg rounded-3xl border border-(--accent)/40 bg-white/5 p-8 text-center shadow-2xl backdrop-blur-2xl sm:p-10">
        <div className="bg-(--accent)/15 border-(--accent)/30 mx-auto mb-6 flex size-20 items-center justify-center rounded-full border">
          <Send className="text-(--accent) size-9" aria-hidden="true" />
        </div>

        <h1 className="mb-4 text-3xl font-black uppercase tracking-tight text-white">
          {t('register.success_title', '¡Registro Exitoso!')}
        </h1>

        <p className="mb-8 text-sm/relaxed text-gray-300">
          {t(
            'register.success_msg',
            'Tu cuenta ha sido creada. Por favor, revisa tu correo electrónico para verificar tu cuenta antes de iniciar sesión.',
          )}
        </p>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            className="bg-(--accent) focus-visible:outline-(--accent) flex min-h-11 w-full cursor-pointer items-center justify-center rounded-2xl px-6 py-3.5 text-sm font-black uppercase tracking-widest text-black shadow-xl transition-[transform,background-color] hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
            onClick={() => navigate('/login')}
          >
            {t('register.go_to_login', 'Ir a Iniciar Sesión')}
          </button>

          <button
            type="button"
            className="focus-visible:outline-(--accent) flex min-h-11 w-full cursor-pointer items-center justify-center rounded-2xl border border-white/25 bg-transparent px-6 py-3.5 text-sm font-bold text-gray-200 transition-[color,background-color,border-color,transform] hover:border-white/40 hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
            onClick={() => navigate('/')}
          >
            {t('register.back_home', 'Volver al Inicio')}
          </button>
        </div>
      </div>
    </div>
  );
}

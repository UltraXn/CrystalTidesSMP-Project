import { m as motion } from 'framer-motion';
import { Wrench } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useSEO } from '../hooks/useSEO';

export default function Maintenance() {
  const { t } = useTranslation();
  useSEO({
    title: `${t('maintenance.title', 'Mantenimiento')} | CrystalTides SMP`,
    noindex: true,
  });

  return (
    <div
      style={{
        minBlockSize: '100dvh',
        inlineSize: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg)',
        color: 'var(--text)',
        textAlign: 'center',
        paddingBlock: 'clamp(2rem, 5vw, 3.5rem)',
        paddingInline: 'clamp(1rem, 4vw, 2rem)',
        overflow: 'clip',
        position: 'relative',
      }}
    >
      {/* Background Effects */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at center, rgba(12, 112, 117, 0.2) 0%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
        style={{ position: 'relative', zIndex: 1, maxInlineSize: '42rem', inlineSize: '100%' }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 'clamp(1.25rem, 4vw, 3rem)',
            marginBlockEnd: '2rem',
          }}
        >
          <img
            src="/images/ui/logo.webp"
            alt="CrystalTides Logo"
            width={120}
            height={120}
            style={{ blockSize: 'clamp(72px, 12vw, 120px)', inlineSize: 'auto', objectFit: 'contain' }}
          />
          <motion.div
            aria-hidden="true"
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
            style={{ color: 'var(--accent)' }}
          >
            <Wrench size={72} />
          </motion.div>
        </div>

        <h1
          style={{
            fontSize: 'clamp(1.75rem, 1.25rem + 2.5vw, 3rem)',
            fontWeight: 800,
            lineHeight: 1.15,
            textWrap: 'balance',
            marginBlockEnd: '1rem',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
          }}
        >
          {t('maintenance.title', 'En Mantenimiento')}
        </h1>

        <p
          style={{
            fontSize: 'clamp(1rem, 0.92rem + 0.4vw, 1.2rem)',
            lineHeight: 1.6,
            color: 'var(--muted)',
            maxInlineSize: '60ch',
            marginInline: 'auto',
            marginBlockEnd: '2rem',
            textWrap: 'pretty',
          }}
        >
          {t(
            'maintenance.description',
            'Estamos realizando mejoras importantes en el sitio. Volveremos a estar en línea muy pronto. ¡Gracias por tu paciencia!',
          )}
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', justifyContent: 'center' }}>
          <a
            href="https://discord.com/invite/TDmwYNnvyT"
            target="_blank"
            rel="noopener noreferrer"
            data-testid="discord-link"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#5865F2] px-6 py-3 font-bold text-white no-underline transition-colors hover:bg-[#4752C4] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20" aria-hidden="true">
              <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.125-.094.249-.192.37-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.37.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
            </svg>
            <span>{t('maintenance.join_discord', 'Únete a Discord')}</span>
          </a>
        </div>

        <div className="mt-10 text-sm text-slate-300">
          {t('maintenance.admin_question', '¿Eres administrador?')}{' '}
          <Link
            to="/login"
            data-testid="admin-login-link"
            className="font-semibold text-(--accent) underline underline-offset-4 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
          >
            {t('maintenance.sign_in', 'Iniciar Sesión')}
          </Link>
        </div>
      </motion.div>
    </div>
  );
}

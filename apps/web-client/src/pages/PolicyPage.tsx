import { type ReactElement } from 'react';
import { useParams, Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import ReactMarkdown, { Components } from 'react-markdown';
import { Shield, FileText, Clock, Headset, ArrowLeft } from 'lucide-react';
import Section from '../components/Layout/Section';
import Loader from '../components/UI/Loader';
import { formatDate } from '../utils/date';
import { getPolicy, Policy } from '../services/policyService';
import { useSEO } from '../hooks/useSEO';
import '../styles/pages/policy_page.css';

// -----------------------------------------------------------------------------
// MARKDOWN RENDERER CONFIGURATION
// -----------------------------------------------------------------------------

const POLICY_MARKDOWN_COMPONENTS: Components = {
  h1: ({ children, ...props }) => (
    <h1 className="mb-6 mt-10 text-2xl font-extrabold text-white sm:text-3xl" {...props}>
      {children}
    </h1>
  ),
  h2: ({ children, ...props }) => (
    <h2 className="mb-4 mt-10 flex items-center gap-3 text-xl font-bold text-white sm:text-2xl" {...props}>
      {children}
    </h2>
  ),
  h3: ({ children, ...props }) => (
    <h3 className="mb-3 mt-7 text-lg font-bold text-(--accent) sm:text-xl" {...props}>
      {children}
    </h3>
  ),
  p: ({ children, ...props }) => (
    <p className="mb-5 leading-relaxed text-slate-200" {...props}>
      {children}
    </p>
  ),
  ul: ({ children, ...props }) => (
    <ul className="mb-6 list-disc space-y-2.5 ps-6 text-slate-200" {...props}>
      {children}
    </ul>
  ),
  li: ({ children, ...props }) => (
    <li className="ps-1 leading-relaxed" {...props}>
      {children}
    </li>
  ),
  strong: ({ children, ...props }) => (
    <strong className="font-bold text-white" {...props}>
      {children}
    </strong>
  ),
  a: ({ children, ...props }) => (
    <a target="_blank" rel="noopener noreferrer" {...props}>
      {children}
    </a>
  ),
  blockquote: ({ children, ...props }) => <blockquote {...props}>{children}</blockquote>,
};

// -----------------------------------------------------------------------------
// SUB-COMPONENTS
// -----------------------------------------------------------------------------

function PolicyLoadingState(): ReactElement {
  return (
    <Section>
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Loader />
      </div>
    </Section>
  );
}

function PolicyNotFoundState(): ReactElement {
  const { t } = useTranslation();

  return (
    <Section>
      <div className="flex min-h-[60dvh] flex-col items-center justify-center px-4 py-16 text-center sm:py-20">
        <Shield size={64} aria-hidden="true" className="mb-6 text-(--accent) opacity-70" />
        <h1 className="mb-3 text-2xl font-extrabold text-white text-balance sm:text-3xl">
          {t('policies.not_found', 'Política no encontrada')}
        </h1>
        <p className="max-w-[50ch] text-base text-slate-300 text-pretty">
          {t(
            'policies.not_found_desc',
            'Lo sentimos, la página que buscas no existe o ha sido movida.',
          )}
        </p>
        <Link
          to="/"
          className="bg-(--accent) mt-8 inline-flex min-h-11 items-center gap-2 rounded-xl px-6 py-3 font-bold text-black shadow-lg transition-colors hover:brightness-110 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
        >
          <ArrowLeft size={18} aria-hidden="true" /> {t('common.back_home', 'Volver al Inicio')}
        </Link>
      </div>
    </Section>
  );
}

const SUPPORTED_LANGUAGES = ['es', 'en'] as const;
type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

interface LanguageTabsProps {
  currentLanguage: string;
  onLanguageChange: (lang: SupportedLanguage) => void;
}

function LanguageTabs({
  currentLanguage,
  onLanguageChange,
}: Readonly<LanguageTabsProps>): ReactElement {
  const { t } = useTranslation();

  return (
    <div className="policy-lang-tabs" role="group" aria-label={t('policies.language_selector', 'Idioma del documento')}>
      {SUPPORTED_LANGUAGES.map((lang) => {
        const isActive = currentLanguage.startsWith(lang);
        const label =
          lang === 'es'
            ? t('common.switch_es', 'Cambiar idioma a Español')
            : t('common.switch_en', 'Switch language to English');
        return (
          <button
            key={lang}
            type="button"
            aria-pressed={isActive}
            aria-label={label}
            onClick={() => onLanguageChange(lang)}
            className="policy-lang-btn"
          >
            {lang.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}

interface PolicyHeaderProps {
  slug: string;
  title: string;
  updatedAt: string;
  currentLanguage: string;
  onLanguageChange: (lang: SupportedLanguage) => void;
}

function PolicyHeader({
  slug,
  title,
  updatedAt,
  currentLanguage,
  onLanguageChange,
}: Readonly<PolicyHeaderProps>): ReactElement {
  const { t } = useTranslation();
  const Icon = slug === 'privacy' ? Shield : FileText;

  return (
    <header className="policy-header">
      <div className="policy-header-icon" aria-hidden="true">
        <Icon size={32} />
      </div>

      <h1>{title}</h1>

      <LanguageTabs currentLanguage={currentLanguage} onLanguageChange={onLanguageChange} />

      <div className="policy-updated-badge">
        <Clock size={14} aria-hidden="true" style={{ color: 'var(--accent)' }} />
        <span>
          {t('policies.last_update', 'Última actualización')}:{' '}
          <strong className="font-semibold text-white">{formatDate(updatedAt)}</strong>
        </span>
      </div>
    </header>
  );
}

interface PolicyClausesProps {
  content: string;
}

function PolicyClauses({ content }: Readonly<PolicyClausesProps>): ReactElement {
  return (
    <article className="policy-content">
      <div className="policy-content-divider" aria-hidden="true" />
      <ReactMarkdown components={POLICY_MARKDOWN_COMPONENTS}>{content}</ReactMarkdown>
    </article>
  );
}

function PolicySupportFooter(): ReactElement {
  const { t } = useTranslation();

  return (
    <footer className="policy-footer">
      <div className="policy-support-card">
        <span className="text-base text-slate-200">
          {t('policies.contact_support_msg', '¿Tienes dudas sobre nuestras políticas?')}
        </span>
        <Link to="/support" className="policy-support-btn">
          <Headset size={18} aria-hidden="true" />{' '}
          {t('policies.contact_support_btn', 'Contactar Soporte')}
        </Link>
      </div>
      <p className="mt-2 text-slate-400">© {new Date().getFullYear()} CrystalTides SMP.</p>
    </footer>
  );
}

// -----------------------------------------------------------------------------
// PURE RESOLVER HELPERS
// -----------------------------------------------------------------------------

function resolveLocalizedTitle(policy: Policy, language: string): string {
  if (language.startsWith('en') && policy.title_en) {
    return policy.title_en;
  }
  return policy.title;
}

function resolveLocalizedContent(policy: Policy, language: string): string {
  if (language.startsWith('en') && policy.content_en) {
    return policy.content_en;
  }
  return policy.content;
}

// -----------------------------------------------------------------------------
// MAIN COMPONENT
// -----------------------------------------------------------------------------

export default function PolicyPage(): ReactElement {
  const { slug } = useParams<{ slug: string }>();
  const { t, i18n } = useTranslation();

  const {
    data: policy = null,
    isLoading: loading,
    isError: error,
  } = useQuery<Policy | null>({
    queryKey: ['policy', slug],
    queryFn: async () => {
      if (!slug) return null;
      return await getPolicy(slug);
    },
    enabled: Boolean(slug),
    staleTime: 60_000,
  });

  useSEO({
    title: policy
      ? `${resolveLocalizedTitle(policy, i18n.language)} | CrystalTides SMP`
      : 'Políticas y Términos | CrystalTides SMP',
    description: policy
      ? resolveLocalizedContent(policy, i18n.language)
          .replace(/[#*_`>]/g, '')
          .slice(0, 155)
      : 'Políticas de privacidad, términos de servicio y avisos legales de CrystalTides SMP.',
    canonical: slug
      ? `https://crystaltidessmp.net/policies/${encodeURIComponent(slug)}`
      : undefined,
    noindex: Boolean(error),
  });

  if (loading) {
    return <PolicyLoadingState />;
  }

  if (error || !policy) {
    return <PolicyNotFoundState />;
  }

  const displayTitle = resolveLocalizedTitle(policy, i18n.language);
  const displayContent = resolveLocalizedContent(policy, i18n.language);

  return (
    <Section className="policy-page">
      <div className="policy-ambient-bg" aria-hidden="true" />

      <div className="policy-container">
        <div className="policy-back-row">
          <Link to="/" className="policy-back-btn">
            <ArrowLeft size={18} aria-hidden="true" /> {t('common.back', 'Volver')}
          </Link>
        </div>

        <PolicyHeader
          slug={policy.slug}
          title={displayTitle}
          updatedAt={policy.updated_at}
          currentLanguage={i18n.language}
          onLanguageChange={(lang) => i18n.changeLanguage(lang)}
        />

        <PolicyClauses content={displayContent} />

        <PolicySupportFooter />
      </div>
    </Section>
  );
}

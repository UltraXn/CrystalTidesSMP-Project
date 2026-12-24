import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ACTION_PRIMARY, PAGE_WIDTH } from '../components/Layout/pageStyles';
import AccentTitle from '../components/UI/AccentTitle';
import { useSEO } from '../hooks/useSEO';

export default function NotFound() {
  const { t } = useTranslation();

  useSEO({
    title: t('seo.notfound.title'),
    description: t('seo.notfound.description'),
    noindex: true,
  });

  return (
    <div
      className={`${PAGE_WIDTH} grid min-h-[80dvh] content-center items-end gap-10 pb-20 pt-32 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-16 lg:pb-32 lg:pt-52`}
    >
      <p
        aria-hidden="true"
        className="text-(--accent) select-none text-[clamp(9rem,43vw,22.5rem)]/[0.8] font-extrabold italic tracking-[-0.03em] lg:text-[clamp(17rem,25vw,22.5rem)]/[0.8]"
      >
        404
      </p>
      <div>
        <img
          src="/images/ui/logo.webp"
          alt=""
          width={112}
          height={112}
          className="mb-8 h-auto w-24 transition-transform duration-300 motion-safe:hover:-translate-y-2 lg:w-28"
        />
        <h1 className="section-title">
          <AccentTitle
            title={t('not_found_page.title')}
            accent={t('not_found_page.title_accent')}
          />
        </h1>
        <p className="section-intro mb-8 mt-6">{t('not_found_page.description')}</p>
        <Link to="/" className={ACTION_PRIMARY}>
          {t('not_found_page.button')}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

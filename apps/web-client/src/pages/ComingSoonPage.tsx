import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import ComingSoon from '../components/UI/ComingSoon';
import { useSEO } from '../hooks/useSEO';

/** The page of a system that is not ready yet, so the links to it keep working. */
export default function ComingSoonPage({ titleKey }: Readonly<{ titleKey: string }>) {
  const { t } = useTranslation();
  const title = t(titleKey);
  useSEO({
    title: `${title} | CrystalTides SMP`,
    description: t('coming_soon.description'),
    noindex: true,
  });

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-24 pt-32 sm:px-6">
      <ComingSoon title={title} headingLevel="h1" />
      <p className="mt-6 text-center">
        <Link
          to="/"
          className="text-(--accent) focus-visible:outline-(--accent) inline-flex min-h-11 items-center rounded-lg px-4 font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t('common.back_home', 'Volver al Inicio')}
        </Link>
      </p>
    </div>
  );
}

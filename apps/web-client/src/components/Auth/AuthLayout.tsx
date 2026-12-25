import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import AccentTitle from '../UI/AccentTitle';
import { PAGE_WIDTH, TEXT_LINK } from '../Layout/pageStyles';

interface AuthLayoutProps {
  title: string;
  accent: string;
  subtitle?: string;
  /** Link home: below the title on wide screens, after the form on narrow ones. */
  backLabel?: string;
  children: ReactNode;
}

/** Account pages: title on the left, form on the right. */
export default function AuthLayout({
  title,
  accent,
  subtitle,
  backLabel,
  children,
}: Readonly<AuthLayoutProps>) {
  return (
    <div
      className={`${PAGE_WIDTH} grid content-start gap-10 pb-20 pt-32 md:pt-44 lg:grid-cols-[minmax(0,1fr)_minmax(0,36.5rem)] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:pb-36 lg:pt-52`}
    >
      <div>
        <h1 className="[&_em]:text-(--accent) wrap-anywhere text-[clamp(2.75rem,1.6rem+4.4vw,5.25rem)]/[1.02] font-extrabold tracking-[-0.03em] text-white">
          <AccentTitle title={title} accent={accent} />
        </h1>
        {subtitle && <p className="section-intro mt-6">{subtitle}</p>}
      </div>
      <div className="border-white/8 xl:pl-25 max-lg:border-t max-lg:pt-10 lg:row-span-2 lg:border-l lg:pl-12">
        {children}
      </div>
      {backLabel && (
        <Link to="/" className={`${TEXT_LINK} justify-self-start lg:self-end`}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          {backLabel}
        </Link>
      )}
    </div>
  );
}

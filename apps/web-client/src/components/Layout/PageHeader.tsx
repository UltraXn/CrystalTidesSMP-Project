import type { ReactNode } from 'react';
import AccentTitle from '../UI/AccentTitle';
import { PAGE_WIDTH } from './pageStyles';

interface PageHeaderProps {
  title: string;
  /** Part of the title shown in accent italics. */
  accent: string;
  subtitle?: string;
  /** Actions below the subtitle. */
  children?: ReactNode;
}

export default function PageHeader({
  title,
  accent,
  subtitle,
  children,
}: Readonly<PageHeaderProps>) {
  return (
    <header className="border-white/8 border-b pb-14 pt-32 md:pb-24 md:pt-52">
      <div className={PAGE_WIDTH}>
        <h1 className="[&_em]:text-(--accent) wrap-anywhere text-[clamp(2.5rem,1.6rem+4vw,4.5rem)]/[1.05] font-extrabold tracking-[-0.03em] text-white">
          <AccentTitle title={title} accent={accent} />
        </h1>
        {subtitle && <p className="section-intro mt-6">{subtitle}</p>}
        {children && (
          <div className="mt-8 flex flex-wrap items-center gap-4 sm:gap-8">{children}</div>
        )}
      </div>
    </header>
  );
}

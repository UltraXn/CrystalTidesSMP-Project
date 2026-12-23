import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export function ComingSoonBadge({ children }: Readonly<{ children?: ReactNode }>) {
  const { t } = useTranslation();
  return (
    <span className="bg-white/8 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold text-gray-300">
      {children ?? t('coming_soon.badge')}
    </span>
  );
}

/** Takes the place of one action, such as a button. */
export function ComingSoonAction({ label }: Readonly<{ label: string }>) {
  return (
    <p className="bg-white/3 flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-white/10 px-4 py-2.5 text-left text-sm font-semibold text-gray-300">
      {label}
      <ComingSoonBadge />
    </p>
  );
}

interface ComingSoonProps {
  title: string;
  headingLevel?: 'h1' | 'h2';
}

/** Takes the place of a system that is not ready yet (config/features.ts). */
export default function ComingSoon({
  title,
  headingLevel: Heading = 'h2',
}: Readonly<ComingSoonProps>) {
  const { t } = useTranslation();
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="bg-white/3 rounded-2xl border border-white/10 px-6 py-12 text-center"
    >
      <ComingSoonBadge />
      <Heading
        id={headingId}
        className="mt-5 text-balance text-2xl font-bold tracking-tight text-white sm:text-3xl"
      >
        {title}
      </Heading>
      <p className="mx-auto mt-3 max-w-xl text-pretty text-base/relaxed text-gray-300">
        {t('coming_soon.description')}
      </p>
    </section>
  );
}

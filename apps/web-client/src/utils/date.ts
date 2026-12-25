/**
 * Date and time formatting utilities with explicit locale and UTC timezone
 * to prevent SSR hydration mismatches and ensure deterministic rendering.
 */

export const formatDate = (
  date: string | number | Date,
  options?: Intl.DateTimeFormatOptions,
): string => {
  const d = typeof date === 'object' && date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('es-ES', {
    timeZone: 'UTC',
    ...options,
  });
};

export const formatTime = (
  date: string | number | Date,
  options?: Intl.DateTimeFormatOptions,
): string => {
  const d = typeof date === 'object' && date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString('es-ES', {
    timeZone: 'UTC',
    ...options,
  });
};

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
];

/** "hace 5 minutos", "yesterday"... in the given language. */
export const formatRelativeTime = (date: string, language: string): string => {
  const seconds = (Date.now() - new Date(date).getTime()) / 1000;
  const [unit, size] = RELATIVE_UNITS.find(([, s]) => seconds >= s) ?? ['second', 1];
  const amount = unit === 'second' ? 0 : -Math.floor(seconds / size);
  return new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(amount, unit);
};

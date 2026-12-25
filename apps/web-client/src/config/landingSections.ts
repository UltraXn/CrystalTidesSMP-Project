/** Landing sections that have their own path (`/rules`); the path matches the section id. */
export const LANDING_SECTIONS = [
  'rules',
  'donors',
  'news',
  'suggestions',
  'contests',
  'stories',
] as const;

const SECTION_IDS: ReadonlySet<string> = new Set(LANDING_SECTIONS);

export const getLandingSection = (pathname: string): string | null => {
  const id = pathname.replace(/^\/|\/$/g, '');
  return SECTION_IDS.has(id) ? id : null;
};

export const isLandingPath = (pathname: string): boolean =>
  pathname === '/' || getLandingSection(pathname) !== null;

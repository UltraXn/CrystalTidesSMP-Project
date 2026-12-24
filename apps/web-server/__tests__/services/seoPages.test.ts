import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SEO_PAGES, type SeoLang } from '../../data/seoPages.js';

const KEYS: Record<string, [title: string, description: string]> = {
  '/': ['seo.title', 'seo.description'],
  '/wiki': ['seo.wiki_title', 'seo.wiki_desc'],
  '/launcher': ['launcher_page.seo_title', 'launcher_page.seo_desc'],
  '/news': ['seo.blog.title', 'seo.blog.description'],
};
const PAGES = Object.keys(SEO_PAGES);

const loadLocale = (lang: SeoLang): unknown =>
  JSON.parse(
    readFileSync(
      new URL(`../../../web-client/src/locales/${lang}/global.json`, import.meta.url),
      'utf8',
    ),
  );

const translate = (locale: unknown, key: string): string => {
  const text = key
    .split('.')
    .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], locale);
  return String(text)
    .replaceAll('{{serverVersion}}', '1.21+')
    .replaceAll('{{serverAddress}}', 'mc.crystaltidessmp.net');
};

describe('SEO_PAGES', () => {
  it.each(['es', 'en'] as const)('repeats the texts of the web client in %s', (lang) => {
    const locale = loadLocale(lang);
    for (const page of PAGES) {
      const name = page.slice(1);
      const [title, description] = KEYS[page] ?? [`seo.${name}.title`, `seo.${name}.description`];
      expect(SEO_PAGES[page][lang], page).toEqual({
        title: translate(locale, title),
        description: translate(locale, description),
      });
    }
  });
});

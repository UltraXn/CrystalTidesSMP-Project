import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { SERVER_VERSION } from '../config/server';
import i18n from '../i18n';
import english from '../locales/en/global.json';
import spanish from '../locales/es/global.json';
import { findTranslationKeys } from '../test/translationKeys';

describe('i18n dynamic loading', () => {
  it('loads Spanish synchronously as default language', () => {
    expect(i18n.language).toBe('es');
    expect(i18n.t('about.roles.radar.builder')).toBe('Constructor');
  });

  it('loads English on-demand via backend module when language changes', async () => {
    await i18n.changeLanguage('en');
    expect(i18n.language).toBe('en');
    expect(i18n.t('about.roles.radar.builder')).toBe('Builder');

    // Switch back to Spanish for other test suites
    await i18n.changeLanguage('es');
    expect(i18n.language).toBe('es');
    expect(i18n.t('about.roles.radar.builder')).toBe('Constructor');
  });

  it('fills in the server version without passing it', () => {
    expect(i18n.t('seo.title')).toBe(
      `CrystalTides SMP | Servidor de Minecraft Survival Java ${SERVER_VERSION}`,
    );
  });
});

type Catalog = Record<string, unknown>;

/** Every text of the catalog by its full key. */
function flatten(node: Catalog, prefix = ''): Map<string, unknown> {
  return new Map(
    Object.entries(node).flatMap(([name, value]): [string, unknown][] =>
      typeof value === 'object' && value !== null
        ? [...flatten(value as Catalog, `${prefix}${name}.`)]
        : [[`${prefix}${name}`, value]],
    ),
  );
}

const PLURAL_SUFFIXES = ['_zero', '_one', '_two', '_few', '_many', '_other'];

/** The catalog has the key itself, its plural forms, or a group of keys under it. */
function hasKey(texts: Map<string, unknown>, key: string): boolean {
  return (
    texts.has(key) ||
    PLURAL_SUFFIXES.some((suffix) => texts.has(key + suffix)) ||
    [...texts.keys()].some((name) => name.startsWith(`${key}.`))
  );
}

const variablesOf = (text: unknown): string[] =>
  [...new Set([...String(text).matchAll(/\{\{\s*([^},\s]+)/g)].map((match) => match[1]))].sort();

const catalogs = { es: flatten(spanish), en: flatten(english) };

const ADMIN_TABS = [
  'overview',
  'settings',
  'logs',
  'docs',
  'users',
  'donations',
  'news',
  'events',
  'gamification',
  'roadmap',
  'suggestions',
  'polls',
  'wiki',
  'locations',
  'staff_hub',
  'team',
  'tickets',
  'gacha_dev',
];

describe('Spanish and English catalogs', () => {
  it('have the same keys', () => {
    expect([...catalogs.en.keys()].sort()).toEqual([...catalogs.es.keys()].sort());
  });

  it('use the same variables in each text', () => {
    const different = [...catalogs.es].filter(
      ([key, text]) => variablesOf(text).join() !== variablesOf(catalogs.en.get(key)).join(),
    );
    expect(different).toEqual([]);
  });

  describe.each(Object.entries(catalogs))('%s', (_language, texts) => {
    it('has no empty text', () => {
      const empty = [...texts].filter(([, text]) => typeof text !== 'string' || !text.trim());
      expect(empty).toEqual([]);
    });

    it('has every key written in the source', () => {
      const uses = findTranslationKeys(path.resolve(__dirname, '..'));
      expect(uses.length).toBeGreaterThan(1000);
      const missing = uses
        .filter(({ key }) => !hasKey(texts, key))
        .map(({ key, file }) => `${key} (${file})`);
      expect(missing).toEqual([]);
    });

    it('has a header for every admin tab', () => {
      const missing = ADMIN_TABS.filter((tab) => !texts.has(`admin.headers.${tab}`));
      expect(missing).toEqual([]);
    });
  });
});

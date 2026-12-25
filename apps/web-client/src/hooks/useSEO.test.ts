import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let mockLang = 'es';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { language: mockLang },
  }),
}));

import { useSEO } from './useSEO';

describe('useSEO', () => {
  beforeEach(() => {
    mockLang = 'es';
    document.head.innerHTML = '';
    document.title = '';
    document.documentElement.lang = '';
  });

  it('sets ES canonical, hreflang alternates, and og:locale tags', () => {
    renderHook(() =>
      useSEO({
        title: 'Wiki | CrystalTides SMP',
        description: 'Guía oficial del servidor.',
        keywords: 'minecraft, wiki',
        canonical: 'https://crystaltidessmp.net/wiki',
      }),
    );

    expect(document.title).toBe('Wiki | CrystalTides SMP');
    expect(document.documentElement.lang).toBe('es');
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://crystaltidessmp.net/wiki',
    );
    expect(
      document.querySelector('link[rel="alternate"][hreflang="es"]')?.getAttribute('href'),
    ).toBe('https://crystaltidessmp.net/wiki');
    expect(
      document.querySelector('link[rel="alternate"][hreflang="en"]')?.getAttribute('href'),
    ).toBe('https://crystaltidessmp.net/wiki?lang=en');
    expect(
      document.querySelector('link[rel="alternate"][hreflang="x-default"]')?.getAttribute('href'),
    ).toBe('https://crystaltidessmp.net/wiki');
    expect(document.querySelector('meta[property="og:locale"]')?.getAttribute('content')).toBe(
      'es_ES',
    );
    expect(
      document.querySelector('meta[property="og:locale:alternate"]')?.getAttribute('content'),
    ).toBe('en_US');
  });

  it('makes ?lang=en self-canonical when English is active', () => {
    mockLang = 'en-US';
    renderHook(() =>
      useSEO({
        title: 'Wiki | CrystalTides SMP',
        description: 'Official server guide.',
        canonical: 'https://crystaltidessmp.net/wiki',
      }),
    );

    expect(document.documentElement.lang).toBe('en');
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://crystaltidessmp.net/wiki?lang=en',
    );
    expect(document.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(
      'https://crystaltidessmp.net/wiki?lang=en',
    );
    expect(document.querySelector('meta[property="og:locale"]')?.getAttribute('content')).toBe(
      'en_US',
    );
    expect(
      document.querySelector('meta[property="og:locale:alternate"]')?.getAttribute('content'),
    ).toBe('es_ES');
  });

  it('removes stale canonical, hreflang, description, and keywords when navigating to a noindex page', () => {
    const { unmount } = renderHook(() =>
      useSEO({
        title: 'Inicio | CrystalTides SMP',
        description: 'Descripción pública.',
        keywords: 'minecraft, smp',
        canonical: 'https://crystaltidessmp.net/',
      }),
    );
    expect(document.querySelector('link[rel="canonical"]')).not.toBeNull();
    expect(document.querySelectorAll('link[rel="alternate"][hreflang]')).toHaveLength(3);
    unmount();

    renderHook(() =>
      useSEO({
        title: 'Mi Cuenta | CrystalTides SMP',
        noindex: true,
      }),
    );

    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex, nofollow',
    );
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.querySelectorAll('link[rel="alternate"][hreflang]')).toHaveLength(0);
    expect(document.querySelector('meta[name="description"]')).toBeNull();
    expect(document.querySelector('meta[name="keywords"]')).toBeNull();
  });

  it('injects dynamic JSON-LD and removes it on unmount', () => {
    const { unmount } = renderHook(() =>
      useSEO({
        title: 'Launcher | CrystalTides SMP',
        jsonLd: { '@context': 'https://schema.org', '@type': 'SoftwareApplication' },
      }),
    );

    const script = document.querySelector<HTMLScriptElement>(
      'script[type="application/ld+json"][data-seo-jsonld="dynamic"]',
    );
    expect(script).not.toBeNull();
    expect(JSON.parse(script!.textContent ?? '{}')).toMatchObject({
      '@type': 'SoftwareApplication',
    });

    unmount();
    expect(
      document.querySelector('script[type="application/ld+json"][data-seo-jsonld="dynamic"]'),
    ).toBeNull();
  });
});

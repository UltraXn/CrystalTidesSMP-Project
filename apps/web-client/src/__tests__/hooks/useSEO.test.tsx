import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useSEO } from '@/hooks/useSEO';

describe('useSEO', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.title = '';
  });

  it('sets title, canonical, robots, OG tags, and dynamic JSON-LD when enabled', () => {
    renderHook(() =>
      useSEO({
        title: 'Rankings | CrystalTides SMP',
        description: 'Top players on Java 1.21+',
        canonical: 'https://crystaltidessmp.net/rankings',
        ogType: 'website',
        jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Rankings' },
      }),
    );

    expect(document.title).toBe('Rankings | CrystalTides SMP');
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://crystaltidessmp.net/rankings',
    );
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'index, follow',
    );
    expect(document.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(
      'https://crystaltidessmp.net/rankings',
    );
    expect(document.querySelector('meta[property="og:image"]')?.getAttribute('content')).toBe(
      'https://crystaltidessmp.net/images/og-default.jpg',
    );
    expect(
      document.querySelector('script[type="application/ld+json"][data-seo-jsonld="dynamic"]'),
    ).not.toBeNull();
  });

  it('does not mutate document head when enabled is false (embedded mode)', () => {
    document.title = 'Home Title';
    renderHook(() =>
      useSEO({
        title: 'Rules Title',
        canonical: 'https://crystaltidessmp.net/rules',
        enabled: false,
      }),
    );

    expect(document.title).toBe('Home Title');
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
  });

  it('sets noindex, nofollow when noindex is true', () => {
    renderHook(() =>
      useSEO({
        title: '404 Not Found',
        noindex: true,
      }),
    );

    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex, nofollow',
    );
  });
});

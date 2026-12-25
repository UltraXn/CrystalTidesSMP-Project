import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { SERVER_VERSION } from '../config/server';

export interface SEOProps {
  title: string;
  description?: string;
  keywords?: string;
  canonical?: string;
  ogImage?: string;
  ogType?: 'website' | 'article' | 'profile';
  robots?: string;
  noindex?: boolean;
  enabled?: boolean;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

const TAGS = {
  META: 'meta',
  LINK: 'link',
  SCRIPT: 'script',
} as const;

const ATTRS = {
  NAME: 'name',
  PROPERTY: 'property',
  CONTENT: 'content',
  REL: 'rel',
  HREF: 'href',
  HREFLANG: 'hreflang',
} as const;

const SEO_CONSTANTS = {
  DEFAULT_TITLE: `CrystalTides SMP | Servidor de Minecraft Survival Java ${SERVER_VERSION}`,
  DEFAULT_LANG: 'es',
  DEFAULT_URL: 'https://crystaltidessmp.net/',
  DEFAULT_OG_IMAGE: 'https://crystaltidessmp.net/images/og-default.jpg',
  CANONICAL: 'canonical',
  ALTERNATE: 'alternate',
  X_DEFAULT: 'x-default',
  JSON_LD_SELECTOR: 'script[type="application/ld+json"][data-seo-jsonld="dynamic"]',
} as const;

const getOrCreateElement = <T extends HTMLElement>(
  selector: string,
  tagName: string,
  setup: (el: T) => void,
): T => {
  let el = document.querySelector<T>(selector);
  if (!el) {
    el = document.createElement(tagName) as T;
    setup(el);
    document.head.appendChild(el);
  }
  return el;
};

function removeMetaTag(name: string): void {
  document.querySelector<HTMLMetaElement>(`${TAGS.META}[${ATTRS.NAME}="${name}"]`)?.remove();
}

function removeOgTag(property: string): void {
  document
    .querySelector<HTMLMetaElement>(`${TAGS.META}[${ATTRS.PROPERTY}="${property}"]`)
    ?.remove();
}

function updateMetaTag(name: string, content?: string): void {
  if (!content) {
    removeMetaTag(name);
    return;
  }
  const meta = getOrCreateElement<HTMLMetaElement>(
    `${TAGS.META}[${ATTRS.NAME}="${name}"]`,
    TAGS.META,
    (el) => el.setAttribute(ATTRS.NAME, name),
  );
  meta.setAttribute(ATTRS.CONTENT, content);
}

function updateOgTag(property: string, content?: string): void {
  if (!content) {
    removeOgTag(property);
    return;
  }
  const meta = getOrCreateElement<HTMLMetaElement>(
    `${TAGS.META}[${ATTRS.PROPERTY}="${property}"]`,
    TAGS.META,
    (el) => el.setAttribute(ATTRS.PROPERTY, property),
  );
  meta.setAttribute(ATTRS.CONTENT, content);
}

function removeCanonicalAndHreflang(): void {
  document
    .querySelector<HTMLLinkElement>(`${TAGS.LINK}[${ATTRS.REL}="${SEO_CONSTANTS.CANONICAL}"]`)
    ?.remove();
  document
    .querySelectorAll<HTMLLinkElement>(
      `${TAGS.LINK}[${ATTRS.REL}="${SEO_CONSTANTS.ALTERNATE}"][${ATTRS.HREFLANG}]`,
    )
    .forEach((el) => el.remove());
}

function updateCanonical(canonical?: string): void {
  if (!canonical) return;
  const link = getOrCreateElement<HTMLLinkElement>(
    `${TAGS.LINK}[${ATTRS.REL}="${SEO_CONSTANTS.CANONICAL}"]`,
    TAGS.LINK,
    (el) => el.setAttribute(ATTRS.REL, SEO_CONSTANTS.CANONICAL),
  );
  link.setAttribute(ATTRS.HREF, canonical);
}

function setHreflang(hreflang: string, href: string): void {
  const link = getOrCreateElement<HTMLLinkElement>(
    `${TAGS.LINK}[${ATTRS.REL}="${SEO_CONSTANTS.ALTERNATE}"][${ATTRS.HREFLANG}="${hreflang}"]`,
    TAGS.LINK,
    (el) => {
      el.setAttribute(ATTRS.REL, SEO_CONSTANTS.ALTERNATE);
      el.setAttribute(ATTRS.HREFLANG, hreflang);
    },
  );
  link.setAttribute(ATTRS.HREF, href);
}

function updateHreflangTags(baseUrl: string): void {
  const cleanBase = baseUrl.split('?')[0];
  setHreflang('es', cleanBase);
  setHreflang('en', `${cleanBase}?lang=en`);
  setHreflang(SEO_CONSTANTS.X_DEFAULT, cleanBase);
}

function updateOpenGraphTags(
  title: string,
  description: string | undefined,
  ogImage: string,
  ogUrl: string,
  ogType: string,
  locale: string,
  alternateLocale: string,
): void {
  updateOgTag('og:title', title);
  updateOgTag('og:description', description);
  updateOgTag('og:image', ogImage);
  updateOgTag('og:url', ogUrl);
  updateOgTag('og:type', ogType);
  updateOgTag('og:locale', locale);
  updateOgTag('og:locale:alternate', alternateLocale);
}

function updateTwitterTags(title: string, description: string | undefined, ogImage: string): void {
  updateMetaTag('twitter:title', title);
  updateMetaTag('twitter:description', description);
  updateMetaTag('twitter:image', ogImage);
}

function updateJsonLd(jsonLd?: Record<string, unknown> | Record<string, unknown>[]): () => void {
  const existing = document.querySelector<HTMLScriptElement>(SEO_CONSTANTS.JSON_LD_SELECTOR);
  if (!jsonLd) {
    existing?.remove();
    return () => {};
  }

  const script =
    existing ??
    (() => {
      const el = document.createElement(TAGS.SCRIPT);
      el.type = 'application/ld+json';
      el.dataset.seoJsonld = 'dynamic';
      document.head.appendChild(el);
      return el;
    })();

  script.textContent = JSON.stringify(jsonLd);

  return () => {
    script.remove();
  };
}

export function useSEO({
  title,
  description,
  keywords,
  canonical,
  ogImage,
  ogType = 'website',
  robots,
  noindex = false,
  enabled = true,
  jsonLd,
}: Readonly<SEOProps>): void {
  const { i18n } = useTranslation();
  const currentLang = i18n?.language || SEO_CONSTANTS.DEFAULT_LANG;
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    if (!enabled) return;

    const lang = currentLang.startsWith('en') ? 'en' : 'es';
    const locale = lang === 'en' ? 'en_US' : 'es_ES';
    const alternateLocale = lang === 'en' ? 'es_ES' : 'en_US';

    document.documentElement.lang = lang;
    const resolvedTitle = title || SEO_CONSTANTS.DEFAULT_TITLE;
    document.title = resolvedTitle;

    const resolvedRobots = noindex ? 'noindex, nofollow' : (robots ?? 'index, follow');
    updateMetaTag('robots', resolvedRobots);
    updateMetaTag('description', description);
    updateMetaTag('keywords', keywords);

    const rawBaseCanonical = (
      canonical ??
      (typeof window !== 'undefined'
        ? `https://crystaltidessmp.net${window.location.pathname}`
        : SEO_CONSTANTS.DEFAULT_URL)
    ).split('?')[0];

    const resolvedCanonical = lang === 'en' ? `${rawBaseCanonical}?lang=en` : rawBaseCanonical;

    if (noindex) {
      removeCanonicalAndHreflang();
    } else {
      updateCanonical(resolvedCanonical);
      updateHreflangTags(rawBaseCanonical);
    }

    const resolvedOgImage = ogImage || SEO_CONSTANTS.DEFAULT_OG_IMAGE;

    updateOpenGraphTags(
      resolvedTitle,
      description,
      resolvedOgImage,
      resolvedCanonical,
      ogType,
      locale,
      alternateLocale,
    );

    updateTwitterTags(resolvedTitle, description, resolvedOgImage);

    const parsedJsonLd = serializedJsonLd
      ? (JSON.parse(serializedJsonLd) as Record<string, unknown> | Record<string, unknown>[])
      : undefined;
    const cleanupJsonLd = updateJsonLd(parsedJsonLd);

    return () => {
      cleanupJsonLd();
    };
  }, [
    enabled,
    title,
    description,
    keywords,
    canonical,
    ogImage,
    ogType,
    robots,
    noindex,
    serializedJsonLd,
    currentLang,
  ]);
}

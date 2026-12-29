import supabase from './supabaseService.js';
import { SEO_PAGES, SITE_URL, type SeoLang } from '../data/seoPages.js';

type JsonLd = Record<string, unknown>;

interface SeoHead {
  title: string;
  description: string;
  /** Path of the canonical URL. Null for a page that does not exist, which is not indexed. */
  path: string | null;
  type: 'website' | 'article';
  image?: string | null;
  jsonLd?: JsonLd[];
}

const DEFAULT_IMAGE = `${SITE_URL}/images/og-default.jpg`;
const DESCRIPTION_LENGTH = 155;

const PUBLISHER = { '@type': 'Organization', name: 'CrystalTides SMP', url: `${SITE_URL}/` };

const NOT_FOUND: Record<SeoLang, SeoHead> = {
  es: {
    title: '404 — Página no encontrada | CrystalTides SMP',
    description: 'La página que buscas no existe en CrystalTides SMP.',
    path: null,
    type: 'website',
  },
  en: {
    title: '404 — Page not found | CrystalTides SMP',
    description: 'This page does not exist on CrystalTides SMP.',
    path: null,
    type: 'website',
  },
};

const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const toPlainText = (markdown: string): string =>
  markdown
    .replace(/[#*_`>[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const absoluteUrl = (url: string): string =>
  /^https?:\/\//.test(url) ? url : `${SITE_URL}/${url.replace(/^\/+/, '')}`;

const breadcrumbs = (
  section: string,
  sectionPath: string,
  title: string,
  path: string,
): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'CrystalTides SMP', item: `${SITE_URL}/` },
    { '@type': 'ListItem', position: 2, name: section, item: `${SITE_URL}${sectionPath}` },
    { '@type': 'ListItem', position: 3, name: title, item: `${SITE_URL}${path}` },
  ],
});

/** Null when missing: the web client also has articles of its own that are not in the database. */
async function wikiHead(slug: string, lang: SeoLang): Promise<SeoHead | null> {
  const { data, error } = await supabase
    .from('wiki_articles')
    .select('slug, title, content, description, created_at, updated_at')
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const title = data.title.replace(/^[•#\d\s.-]+/, '').trim();
  const path = `/wiki/${encodeURIComponent(data.slug)}`;
  const [lead] = String(data.content || data.description || '')
    .replaceAll(String.raw`\n`, '\n')
    .trim()
    .split(/\n\s*\n/);
  const description =
    toPlainText(lead).slice(0, DESCRIPTION_LENGTH) || SEO_PAGES['/wiki'][lang].description;

  return {
    title: `${title} | Wiki CrystalTides SMP`,
    description,
    path,
    type: 'article',
    jsonLd: [
      breadcrumbs('Wiki', '/wiki', title, path),
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: title,
        description,
        datePublished: data.created_at,
        dateModified: data.updated_at ?? data.created_at,
        mainEntityOfPage: `${SITE_URL}${path}`,
        publisher: PUBLISHER,
      },
    ],
  };
}

async function newsHead(idOrSlug: string, lang: SeoLang): Promise<SeoHead> {
  const { data, error } = await supabase
    .from('news')
    .select('id, slug, status, title, title_en, content, content_en, image, created_at')
    .eq(/^\d+$/.test(idOrSlug) ? 'id' : 'slug', idOrSlug)
    .maybeSingle();
  if (error) throw error;
  if (!data || (data.status && data.status !== 'Published')) return NOT_FOUND[lang];

  const title = (lang === 'en' && data.title_en) || data.title;
  const content = (lang === 'en' && data.content_en) || data.content || '';
  const path = `/news/${encodeURIComponent(data.slug || data.id)}`;
  const image = data.image ? absoluteUrl(data.image) : DEFAULT_IMAGE;

  return {
    title: `${title} | CrystalTides SMP`,
    description:
      toPlainText(content).slice(0, DESCRIPTION_LENGTH) || SEO_PAGES['/news'][lang].description,
    path,
    type: 'article',
    image,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: title,
        datePublished: data.created_at,
        image: [image],
        author: PUBLISHER,
        publisher: PUBLISHER,
        mainEntityOfPage: `${SITE_URL}${path}`,
      },
    ],
  };
}

async function threadHead(idOrSlug: string, lang: SeoLang): Promise<SeoHead> {
  const { data, error } = await supabase
    .from('forum_threads')
    .select('id, slug, title, content, author_name, created_at')
    .eq(/^\d+$/.test(idOrSlug) ? 'id' : 'slug', idOrSlug)
    .maybeSingle();
  if (error) throw error;
  if (!data) return NOT_FOUND[lang];

  const path = `/forum/thread/${encodeURIComponent(data.slug || data.id)}`;
  const text = toPlainText(data.content || '');

  return {
    title:
      lang === 'en'
        ? `${data.title} | CrystalTides SMP forum`
        : `${data.title} | Foro CrystalTides SMP`,
    description: text.slice(0, DESCRIPTION_LENGTH) || SEO_PAGES['/forum'][lang].description,
    path,
    type: 'article',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'DiscussionForumPosting',
        headline: data.title,
        text: text.slice(0, 500),
        url: `${SITE_URL}${path}`,
        datePublished: data.created_at,
        author: { '@type': 'Person', name: data.author_name || 'CrystalTides SMP' },
      },
    ],
  };
}

/** The privacy policy and the terms, which an admin writes in the panel. */
async function policyHead(slug: string, lang: SeoLang): Promise<SeoHead> {
  const { data, error } = await supabase
    .from('site_policies')
    .select('slug, title, title_en, content, content_en')
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw error;
  if (!data) return NOT_FOUND[lang];

  const title = (lang === 'en' && data.title_en) || data.title;
  const content = (lang === 'en' && data.content_en) || data.content || '';

  return {
    title: `${title} | CrystalTides SMP`,
    description: toPlainText(content).slice(0, DESCRIPTION_LENGTH) || title,
    path: `/policies/${encodeURIComponent(data.slug)}`,
    type: 'website',
  };
}

const DYNAMIC_PAGES: [RegExp, (key: string, lang: SeoLang) => Promise<SeoHead | null>][] = [
  [/^\/policies\/([^/]+)$/, policyHead],
  [/^\/wiki\/([^/]+)$/, wikiHead],
  [/^\/news\/([^/]+)$/, newsHead],
  [/^\/forum\/thread\/([^/]+)$/, threadHead],
];

/** Path of the address bar, decoded and without its final slash. Null when it is malformed. */
function normalizePath(rawPath: string): string | null {
  try {
    const path = decodeURIComponent(rawPath);
    let end = path.length;
    while (path[end - 1] === '/') end--;
    return path.slice(0, end) || '/';
  } catch {
    return null;
  }
}

async function resolveHead(path: string, lang: SeoLang): Promise<SeoHead | null> {
  if (Object.hasOwn(SEO_PAGES, path)) return { ...SEO_PAGES[path][lang], path, type: 'website' };

  for (const [pattern, buildHead] of DYNAMIC_PAGES) {
    const key = pattern.exec(path)?.[1];
    if (key) return buildHead(key, lang);
  }
  return null;
}

/** Same rules as `useSEO` in the web client, which updates these tags once the app loads. */
function renderHead({ title, description, path, type, image, jsonLd }: SeoHead, lang: SeoLang) {
  const meta = (attribute: 'name' | 'property', key: string, content: string) =>
    `<meta ${attribute}="${key}" content="${escapeHtml(content)}" />`;
  const link = (attributes: string, href: string) =>
    `<link ${attributes} href="${escapeHtml(href)}" />`;
  const picture = image ?? DEFAULT_IMAGE;

  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    meta('name', 'description', description),
    meta('name', 'robots', path === null ? 'noindex, nofollow' : 'index, follow'),
    meta('property', 'og:type', type),
    meta('property', 'og:locale', lang === 'en' ? 'en_US' : 'es_ES'),
    meta('property', 'og:locale:alternate', lang === 'en' ? 'es_ES' : 'en_US'),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('property', 'og:image', picture),
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', picture),
  ];

  if (path !== null) {
    const url = `${SITE_URL}${path}`;
    const canonical = lang === 'en' ? `${url}?lang=en` : url;
    tags.push(
      link('rel="canonical"', canonical),
      link('rel="alternate" hreflang="es"', url),
      link('rel="alternate" hreflang="en"', `${url}?lang=en`),
      link('rel="alternate" hreflang="x-default"', url),
      meta('property', 'og:url', canonical),
    );
  }

  if (jsonLd) {
    // `<` escaped, so no text of a user can close the script.
    const json = JSON.stringify(jsonLd).replaceAll('<', String.raw`\u003c`);
    tags.push(`<script type="application/ld+json" data-seo-jsonld="dynamic">${json}</script>`);
  }

  return tags.join('\n');
}

/** Head tags of a public page, or null when the page has none of its own. */
export async function getSeoHead(rawPath: string, lang: SeoLang): Promise<string | null> {
  const path = normalizePath(rawPath);
  const head = path === null ? null : await resolveHead(path, lang);
  return head && renderHead(head, lang);
}

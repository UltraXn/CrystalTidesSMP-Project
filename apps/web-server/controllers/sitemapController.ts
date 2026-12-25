import { Request, Response } from 'express';
import supabase from '../services/supabaseService.js';

interface NewsItem {
  id: number;
  slug?: string | null;
  created_at: string;
}

interface WikiArticleItem {
  slug?: string;
  updated_at?: string;
  created_at: string;
}

interface ForumThreadItem {
  slug?: string;
  created_at: string;
}

const buildHreflangXml = (url: string): string => {
  const cleanUrl = url.split('?')[0];
  return (
    `    <xhtml:link rel="alternate" hreflang="es" href="${cleanUrl}" />\n` +
    `    <xhtml:link rel="alternate" hreflang="en" href="${cleanUrl}?lang=en" />\n` +
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${cleanUrl}" />\n`
  );
};

const buildUrlEntryXml = (
  url: string,
  lastmod: string,
  changefreq: string,
  priority: string,
): string =>
  `  <url>\n` +
  `    <loc>${url}</loc>\n` +
  buildHreflangXml(url) +
  `    <lastmod>${lastmod}</lastmod>\n` +
  `    <changefreq>${changefreq}</changefreq>\n` +
  `    <priority>${priority}</priority>\n` +
  `  </url>\n`;

const buildStaticPagesXml = (baseUrl: string, now: string): string => {
  const staticPages = [
    { url: `${baseUrl}/`, priority: '1.0', changefreq: 'daily' },
    { url: `${baseUrl}/launcher`, priority: '0.9', changefreq: 'weekly' },
    { url: `${baseUrl}/wiki`, priority: '0.9', changefreq: 'daily' },
    { url: `${baseUrl}/forum`, priority: '0.9', changefreq: 'daily' },
    { url: `${baseUrl}/news`, priority: '0.9', changefreq: 'daily' },
    { url: `${baseUrl}/vote`, priority: '0.8', changefreq: 'weekly' },
    { url: `${baseUrl}/rules`, priority: '0.8', changefreq: 'monthly' },
    { url: `${baseUrl}/donors`, priority: '0.8', changefreq: 'weekly' },
    { url: `${baseUrl}/status`, priority: '0.7', changefreq: 'hourly' },
    { url: `${baseUrl}/contests`, priority: '0.7', changefreq: 'weekly' },
    { url: `${baseUrl}/stories`, priority: '0.7', changefreq: 'weekly' },
    { url: `${baseUrl}/suggestions`, priority: '0.7', changefreq: 'weekly' },
    { url: `${baseUrl}/policies/privacy`, priority: '0.3', changefreq: 'yearly' },
    { url: `${baseUrl}/policies/tos`, priority: '0.3', changefreq: 'yearly' },
  ];

  let xml = '';
  for (const page of staticPages) {
    xml += buildUrlEntryXml(page.url, now, page.changefreq, page.priority);
  }
  return xml;
};

const buildNewsXml = (newsItems: NewsItem[] | null, baseUrl: string): string => {
  if (!newsItems) return '';
  let xml = '';
  for (const item of newsItems) {
    const slugOrId = item.slug?.trim() ? item.slug.trim() : String(item.id);
    xml += buildUrlEntryXml(
      `${baseUrl}/news/${encodeURIComponent(slugOrId)}`,
      new Date(item.created_at).toISOString(),
      'weekly',
      '0.7',
    );
  }
  return xml;
};

const buildWikiXml = (wikiArticles: WikiArticleItem[] | null, baseUrl: string): string => {
  if (!wikiArticles) return '';
  let xml = '';
  for (const article of wikiArticles) {
    if (!article.slug) continue;
    const lastmod = new Date(article.updated_at ?? article.created_at).toISOString();
    xml += buildUrlEntryXml(
      `${baseUrl}/wiki/${encodeURIComponent(article.slug)}`,
      lastmod,
      'weekly',
      '0.8',
    );
  }
  return xml;
};

const buildForumXml = (forumThreads: ForumThreadItem[] | null, baseUrl: string): string => {
  if (!forumThreads) return '';
  let xml = '';
  for (const thread of forumThreads) {
    if (!thread.slug) continue;
    xml += buildUrlEntryXml(
      `${baseUrl}/forum/thread/${encodeURIComponent(thread.slug)}`,
      new Date(thread.created_at).toISOString(),
      'daily',
      '0.6',
    );
  }
  return xml;
};

function formatErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  if (typeof err === 'string') {
    return err;
  }
  try {
    return JSON.stringify(err);
  } catch {
    return 'Unknown error object';
  }
}

export const getSitemapXml = async (_req: Request, res: Response): Promise<void> => {
  try {
    const baseUrl = 'https://crystaltidessmp.net';
    const now = new Date().toISOString();

    const { data: newsItems } = await supabase
      .from('news')
      .select('id, slug, created_at')
      .eq('status', 'Published')
      .order('created_at', { ascending: false });

    const { data: wikiArticles } = await supabase
      .from('wiki_articles')
      .select('slug, updated_at, created_at')
      .order('updated_at', { ascending: false });

    const { data: forumThreads } = await supabase
      .from('forum_threads')
      .select('slug, created_at')
      .order('created_at', { ascending: false })
      .limit(100);

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n`;

    xml += buildStaticPagesXml(baseUrl, now);
    xml += buildNewsXml(newsItems, baseUrl);
    xml += buildWikiXml(wikiArticles, baseUrl);
    xml += buildForumXml(forumThreads, baseUrl);

    xml += `</urlset>`;

    res.header('Content-Type', 'application/xml; charset=utf-8');
    res.header('Cache-Control', 'public, max-age=3600');
    res.status(200).send(xml);
  } catch (err: unknown) {
    const errorMsg = formatErrorMessage(err);
    console.error('[getSitemapXml] Failed to generate sitemap:', errorMsg);
    res.status(500).send('Error generating sitemap');
  }
};

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Request, Response } from 'express';

const mockFrom = vi.fn();

vi.mock('../services/supabaseService.js', () => ({
  default: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

import { getSitemapXml } from '../controllers/sitemapController.js';

describe('sitemapController.getSitemapXml', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('generates valid XML with /wiki/:slug, /news/:slug, /vote and no /rankings, /map or hash fragments', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'news') {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({
                data: [
                  { id: 42, slug: 'temporada-2-java', created_at: '2026-04-01T12:00:00Z' },
                  { id: 43, slug: null, created_at: '2026-04-02T12:00:00Z' },
                ],
              }),
            }),
          }),
        };
      }
      if (table === 'wiki_articles') {
        return {
          select: () => ({
            order: async () => ({
              data: [
                {
                  slug: 'bestiario-kraken',
                  updated_at: '2026-04-03T10:00:00Z',
                  created_at: '2026-04-01T10:00:00Z',
                },
              ],
            }),
          }),
        };
      }
      if (table === 'forum_threads') {
        return {
          select: () => ({
            order: () => ({
              limit: async () => ({
                data: [{ slug: 'guia-inicial', created_at: '2026-04-04T09:00:00Z' }],
              }),
            }),
          }),
        };
      }
      return {};
    });

    const headers: Record<string, string> = {};
    let sentBody = '';
    let statusCode = 0;

    const res = {
      header: (key: string, value: string) => {
        headers[key] = value;
      },
      status: (code: number) => {
        statusCode = code;
        return {
          send: (body: string) => {
            sentBody = body;
          },
        };
      },
    } as unknown as Response;

    await getSitemapXml({} as Request, res);

    expect(statusCode).toBe(200);
    expect(headers['Content-Type']).toContain('application/xml');
    expect(sentBody).toContain('<loc>https://crystaltidessmp.net/launcher</loc>');
    expect(sentBody).toContain('<loc>https://crystaltidessmp.net/vote</loc>');
    expect(sentBody).toContain('<loc>https://crystaltidessmp.net/wiki/bestiario-kraken</loc>');
    expect(sentBody).toContain('<loc>https://crystaltidessmp.net/news/temporada-2-java</loc>');
    expect(sentBody).toContain('<loc>https://crystaltidessmp.net/news/43</loc>');
    expect(sentBody).toContain('<loc>https://crystaltidessmp.net/forum/thread/guia-inicial</loc>');
    expect(sentBody).not.toContain('/news#article-');
    expect(sentBody).not.toContain('/wiki?article=');
    expect(sentBody).not.toContain('<loc>https://crystaltidessmp.net/rankings</loc>');
    expect(sentBody).not.toContain('<loc>https://crystaltidessmp.net/map</loc>');
  });
});

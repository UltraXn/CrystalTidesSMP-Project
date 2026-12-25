import { Request, Response } from 'express';
import { getSeoHead } from '../services/seoHeadService.js';

/**
 * Head tags nginx puts in index.html, so crawlers and link previews that run no JavaScript see the
 * page they asked for. 204 and errors make nginx keep the default tags.
 */
export const getSeoHeadHtml = async (req: Request, res: Response): Promise<void> => {
  try {
    const lang = req.query.lang === 'en' ? 'en' : 'es';
    const html = await getSeoHead(req.get('X-Seo-Path') ?? '', lang);
    if (html === null) {
      res.status(204).end();
      return;
    }
    res.type('html').send(html);
  } catch (error) {
    console.error('[seoHead] Failed:', error instanceof Error ? error.message : error);
    res.status(500).end();
  }
};

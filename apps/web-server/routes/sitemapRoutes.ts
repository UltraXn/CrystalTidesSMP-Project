import { Router } from 'express';
import { getSitemapXml } from '../controllers/sitemapController.js';
import { getSeoHeadHtml } from '../controllers/seoHeadController.js';

const router = Router();

router.get('/sitemap.xml', getSitemapXml);
router.get('/seo/head', getSeoHeadHtml);

export default router;

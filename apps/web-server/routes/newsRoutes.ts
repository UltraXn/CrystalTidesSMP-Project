import express from 'express';
import * as newsController from '../controllers/newsController.js';
import {
  adminOperation,
  authenticateHumanSession,
  authenticateToken,
  optionalAuthenticateToken,
} from '../middleware/authMiddleware.js';
import { sensitiveActionLimiter } from '../middleware/rateLimitMiddleware.js';

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Noticias
 *   description: Gestión de noticias y anuncios
 */

/**
 * @swagger
 * /news:
 *   get:
 *     summary: Obtener todas las noticias
 *     tags: [Noticias]
 *     responses:
 *       200:
 *         description: Lista de noticias
 *   post:
 *     summary: Crear una nueva noticia (Admin)
 *     tags: [Noticias]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - content
 *             properties:
 *               title:
 *                 type: string
 *               content:
 *                 type: string
 *               category:
 *                 type: string
 *     responses:
 *       201:
 *         description: Noticia creada
 */
import { validate } from '../middleware/validateResource.js';
import {
  createNewsSchema,
  updateNewsSchema,
  createCommentSchema,
  updateCommentSchema,
} from '@crystaltides/shared';

router.get('/', optionalAuthenticateToken, newsController.getAllNews);
router.get('/feed', newsController.getLauncherNewsFeed);
router.get('/launcher-feed', newsController.getLauncherNewsFeed);
router.post(
  '/',
  ...adminOperation('news.manage'),
  validate(createNewsSchema),
  newsController.createNews,
);

router.get('/likes/mine', authenticateToken, newsController.getMyLikedNews);
router.post('/:id/like', authenticateToken, sensitiveActionLimiter, newsController.likeNewsArticle);

router.get('/:id', optionalAuthenticateToken, newsController.getNewsById);
router.get('/:id/comments', newsController.getCommentsByNewsId);
router.post(
  '/:id/comments',
  authenticateToken,
  validate(createCommentSchema),
  newsController.createComment,
);
router.put(
  '/comments/:id',
  authenticateToken,
  validate(updateCommentSchema),
  newsController.updateComment,
);
// The author, or whoever moderates
router.delete('/comments/:id', authenticateHumanSession, newsController.deleteComment);

router.put(
  '/:id',
  ...adminOperation('news.manage'),
  validate(updateNewsSchema),
  newsController.updateNews,
);
router.delete('/:id', ...adminOperation('news.manage'), newsController.deleteNews);

export default router;

import express from 'express';
import { submitCrashReport } from '../controllers/crashReportController.js';
import { validate } from '../middleware/validateResource.js';
import { createCrashReportSchema } from '@crystaltides/shared';
import { crashReportLimiter } from '../middleware/rateLimitMiddleware.js';

const router = express.Router();

/**
 * @swagger
 * /launcher/crash-report:
 *   post:
 *     summary: Ingesta de reporte de crash sanitizado desde el launcher
 *     tags: [Launcher]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - crashType
 *               - title
 *             properties:
 *               crashType:
 *                 type: string
 *               title:
 *                 type: string
 *     responses:
 *       201:
 *         description: Reporte recibido y procesado
 *       400:
 *         description: Payload inválido
 */
router.post(
  '/crash-report',
  crashReportLimiter,
  validate(createCrashReportSchema),
  submitCrashReport,
);

/**
 * @swagger
 * /launcher/versions:
 *   get:
 *     summary: Obtener versiones compatibles del launcher
 *     tags: [Launcher]
 *     responses:
 *       200:
 *         description: Lista de versiones soportadas
 */
router.get('/versions', (_req: express.Request, res: express.Response) => {
  res.json([
    {
      id: '1.20.1-fabric',
      name: 'Crystal Client 1.20.1 Fabric',
      loader: 'fabric',
      loaderVersion: '0.15.11',
      mcVersion: '1.20.1',
      recommended: true,
    },
  ]);
});

export default router;

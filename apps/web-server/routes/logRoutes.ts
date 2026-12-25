import express from 'express';
import * as logsController from '../controllers/logsController.js'; // CoreProtect Logs
import * as logController from '../controllers/logController.js'; // Internal Logs
import { adminOperation, optionalAuthenticateToken } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateResource.js';
import { createLogSchema, reportSecuritySchema } from '@crystaltides/shared';
import { securityReportLimiter } from '../middleware/rateLimitMiddleware.js';

const router = express.Router();

// Security reporting is public: the web client reports failed logins, when
// there is no session yet.
router.post(
  '/security/report',
  securityReportLimiter,
  optionalAuthenticateToken,
  validate(reportSecuritySchema),
  logController.reportSecurityAlert,
);

/**
 * @swagger
 * tags:
 *   name: Logs
 *   description: Auditoría y registros del sistema y juego
 */

/**
 * @swagger
 * /logs:
 *   get:
 *     summary: Obtener logs del panel web (DB)
 *     tags: [Logs]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Número de página
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Cantidad por página
 *       - in: query
 *         name: source
 *         schema:
 *           type: string
 *           enum: [web, game]
 *         description: Fuente del log
 *     responses:
 *       200:
 *         description: Lista de logs recuperada exitosamente
 */
router.get('/', ...adminOperation('audit.read'), logController.getLogs);
router.post(
  '/',
  ...adminOperation('panel.access'),
  validate(createLogSchema),
  logController.createLog,
);

/**
 * @swagger
 * /logs/commands:
 *   get:
 *     summary: Obtener logs de comandos del juego (CoreProtect)
 *     tags: [Logs]
 *     responses:
 *       200:
 *         description: Lista de comandos ejecutados por jugadores
 */
router.get('/commands', ...adminOperation('audit.read'), logsController.getCommandLogs);

export default router;

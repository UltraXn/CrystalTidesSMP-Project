import { Router } from 'express';
import {
  getLatestNewspaper,
  getNewspaperArchive,
  likeNewspaperEdition,
  triggerNewspaperGeneration,
  getDailyQuests,
  triggerQuestsGeneration,
  triggerFullPipeline,
  triggerBossPollGeneration,
  triggerInternalSchedulerPipeline,
} from '../controllers/aiController.js';
import {
  adminOperation,
  authenticateToken,
  requirePermission,
} from '../middleware/authMiddleware.js';
import { sensitiveActionLimiter } from '../middleware/rateLimitMiddleware.js';
import { getOpsReport } from '../services/opsReportService.js';
import { sendSuccess } from '../utils/responseHandler.js';

const router = Router();

router.get(
  '/ops-report',
  (_req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
  },
  ...adminOperation('audit.read'),
  async (_req, res, next) => {
    try {
      sendSuccess(res, await getOpsReport());
    } catch (error) {
      next(error);
    }
  },
);

// Rutas Públicas (Web / Launcher / In-game Bridge)
router.get('/newspaper/latest', getLatestNewspaper);
router.get('/newspaper/archive', getNewspaperArchive);
router.post('/newspaper/:id/like', authenticateToken, sensitiveActionLimiter, likeNewspaperEdition);
router.get('/quests/daily', getDailyQuests);

// Rutas de Administración / Trigger Manual (Protegidas)
router.post(
  '/generate-newspaper',
  ...adminOperation('news.manage'),
  sensitiveActionLimiter,
  triggerNewspaperGeneration,
);
router.post(
  '/generate-quests',
  ...adminOperation('rewards.manage'),
  sensitiveActionLimiter,
  triggerQuestsGeneration,
);
router.post(
  '/generate-boss-poll',
  ...adminOperation('news.manage'),
  sensitiveActionLimiter,
  triggerBossPollGeneration,
);
router.post(
  '/trigger-pipeline',
  // Publishes the newspaper and renews the quests, so it needs both permissions.
  ...adminOperation('news.manage'),
  requirePermission('rewards.manage'),
  sensitiveActionLimiter,
  triggerFullPipeline,
);

// Endpoint interno autenticado para Cloud Scheduler (protegido por x-scheduler-secret / Bearer)
router.post('/internal/run-pipeline', sensitiveActionLimiter, triggerInternalSchedulerPipeline);

export default router;

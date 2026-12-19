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
import { authenticateToken } from '../middleware/authMiddleware.js';
import { sensitiveActionLimiter } from '../middleware/rateLimitMiddleware.js';
import { getOpsReport } from '../services/opsReportService.js';
import { sendSuccess } from '../utils/responseHandler.js';
import { checkRole, ADMIN_ROLES, STAFF_ROLES } from '../utils/roleUtils.js';

const router = Router();

router.get(
  '/ops-report',
  (_req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
  },
  authenticateToken,
  checkRole(STAFF_ROLES),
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
  authenticateToken,
  sensitiveActionLimiter,
  checkRole(ADMIN_ROLES),
  triggerNewspaperGeneration,
);
router.post(
  '/generate-quests',
  authenticateToken,
  sensitiveActionLimiter,
  checkRole(ADMIN_ROLES),
  triggerQuestsGeneration,
);
router.post(
  '/generate-boss-poll',
  authenticateToken,
  sensitiveActionLimiter,
  checkRole(ADMIN_ROLES),
  triggerBossPollGeneration,
);
router.post(
  '/trigger-pipeline',
  authenticateToken,
  sensitiveActionLimiter,
  checkRole(ADMIN_ROLES),
  triggerFullPipeline,
);

// Endpoint interno autenticado para Cloud Scheduler (protegido por x-scheduler-secret / Bearer)
router.post('/internal/run-pipeline', sensitiveActionLimiter, triggerInternalSchedulerPipeline);

export default router;

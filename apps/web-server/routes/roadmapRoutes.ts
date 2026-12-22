import { Router, type RequestHandler } from 'express';
import {
  getRoadmapConfig,
  getUserStreakStatus,
  claimDailyReward,
  updateRoadmapAdminConfig,
} from '../controllers/roadmapController.js';
import {
  authenticateHumanSession,
  authenticateToken,
  require2FA,
} from '../middleware/authMiddleware.js';
import { sendError } from '../utils/responseHandler.js';
import { checkRole, ADMIN_ROLES } from '../utils/roleUtils.js';
import { validate } from '../middleware/validateResource.js';
import { updateRoadmapConfigSchema } from '../schemas/roadmapSchemas.js';

const router = Router();

// Old launchers still open this without a session: refuse them here, without adding
// an entry to the security log for every visit.
const authenticateStreakOwner: RequestHandler = (req, res, next) => {
  if (!req.headers.authorization) {
    sendError(res, 'User ID required', 'UNAUTHORIZED', 401);
    return;
  }
  return authenticateHumanSession(req, res, next);
};

// Public / User Routes
router.get('/config', getRoadmapConfig);
router.get('/streak', authenticateStreakOwner, getUserStreakStatus);
router.post('/claim', authenticateHumanSession, claimDailyReward);

// Admin Management Route: rewards feed the gacha economy, so it needs admin + 2FA.
router.put(
  '/admin/config',
  authenticateToken,
  checkRole(ADMIN_ROLES),
  require2FA,
  validate(updateRoadmapConfigSchema),
  updateRoadmapAdminConfig,
);

export default router;

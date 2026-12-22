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
import { checkRole, ADMIN_ROLES } from '../utils/roleUtils.js';
import { validate } from '../middleware/validateResource.js';
import { updateRoadmapConfigSchema } from '@crystaltides/shared';

const router = Router();

// Old launchers still open this without a session: the controller answers 401
// without adding an entry to the security log for every visit.
const authenticateStreakOwner: RequestHandler = (req, res, next) =>
  req.headers.authorization ? authenticateHumanSession(req, res, next) : next();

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

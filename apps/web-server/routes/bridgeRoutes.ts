import express, { type Request, type RequestHandler } from 'express';
import { authenticateHumanOrService, requirePermission } from '../middleware/authMiddleware.js';
import * as commandService from '../services/commandService.js';
import * as logService from '../services/logService.js';
import { SERVICE_ROLE } from '../utils/roleUtils.js';
import { authorizeCommand } from '../utils/commandPolicy.js';
import { adminCommandLimiter } from '../middleware/rateLimitMiddleware.js';
import { validate } from '../middleware/validateResource.js';
import { queueCommandSchema } from '@crystaltides/shared';

const router = express.Router();

const AUDIT_ACTIONS = {
  QUEUED: 'BRIDGE_COMMAND_QUEUED',
  REJECTED: 'BRIDGE_COMMAND_REJECTED',
} as const;

// Every human-issued console command and every refused attempt is kept in
// system_logs. Chat relayed by the bot is not: Discord already keeps it.
const auditCommand = (req: Request, action: string, details: Record<string, string>) => {
  const user = req.user;
  const isService = user?.role === SERVICE_ROLE;
  logService
    .createLog({
      user_id: isService ? undefined : user?.id,
      username: user?.username ?? user?.email ?? 'Unknown',
      action,
      details: { ...details, role: user?.role ?? 'unknown' },
      source: action === AUDIT_ACTIONS.REJECTED ? 'security' : 'web',
    })
    .catch(console.error);
};

// The bot relays Discord chat without a second factor; authorizeCommand limits it to that.
const requireConsole = requirePermission('console.execute');
const requireConsoleOrService: RequestHandler = (req, res, next) =>
  req.user?.role === SERVICE_ROLE ? next() : requireConsole(req, res, next);

// POST /api/bridge/queue - Queue a console command (console.execute, or the bot's chat relay)
router.post(
  '/queue',
  authenticateHumanOrService,
  requireConsoleOrService,
  adminCommandLimiter,
  validate(queueCommandSchema),
  async (req, res) => {
    const role = (req.user?.role ?? '').toLowerCase();
    const decision = authorizeCommand(role, String(req.body.command));

    if (!decision.allowed) {
      auditCommand(req, AUDIT_ACTIONS.REJECTED, {
        command: String(req.body.command),
        reason: decision.reason,
      });
      return res.status(403).json({ error: `Permission Denied: ${decision.reason}` });
    }

    const result = await commandService.queueCommand(decision.command);
    if (!result.success) {
      return res.status(500).json({ error: 'Failed to queue command' });
    }

    if (role !== SERVICE_ROLE) {
      auditCommand(req, AUDIT_ACTIONS.QUEUED, {
        command: decision.command,
        queue_id: String(result.id),
      });
    }
    res.json({ message: 'Command queued successfully', id: result.id });
  },
);

export default router;

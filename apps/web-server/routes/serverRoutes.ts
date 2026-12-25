import express, { Request, Response } from 'express';
import type { ServerResources, StaffPresence } from '@crystaltides/shared';
import { adminOperation } from '../middleware/authMiddleware.js';
import { sendSuccess } from '../utils/responseHandler.js';

const router = express.Router();

// Nothing measures either of these since the Pterodactyl monitoring was retired. Whether the
// server is up, and with how many players, comes from the probe in serverStatusRoutes.ts.
router.get('/resources', ...adminOperation('panel.access'), (req: Request, res: Response) => {
  sendSuccess<ServerResources>(res, { cpu: null, memory: null });
});

router.get('/staff', (req: Request, res: Response) => {
  sendSuccess<StaffPresence>(res, { members: null });
});

export default router;

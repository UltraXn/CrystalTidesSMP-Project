import express from 'express';
import * as gachaController from '../controllers/gachaController.js';
import { adminOperation, authenticateHumanSession } from '../middleware/authMiddleware.js';
import { gachaRollLimiter, sensitiveActionLimiter } from '../middleware/rateLimitMiddleware.js';
import { validate } from '../middleware/validateResource.js';
import {
  rollGachaSchema,
  gachaHistorySchema,
  gachaStatusSchema,
  addFundsSchema,
} from '@crystaltides/shared';

const router = express.Router();

router.get('/tiers', gachaController.getTiers);

router.post(
  '/roll',
  authenticateHumanSession,
  gachaRollLimiter,
  validate(rollGachaSchema),
  gachaController.roll,
);

router.post(
  '/add-funds',
  ...adminOperation('rewards.manage'),
  sensitiveActionLimiter,
  validate(addFundsSchema),
  gachaController.addFunds,
);

router.get(
  '/history/:userId',
  authenticateHumanSession,
  validate(gachaHistorySchema),
  gachaController.getHistory,
);

router.get(
  '/status/:userId',
  authenticateHumanSession,
  validate(gachaStatusSchema),
  gachaController.getStatus,
);

export default router;

import express from 'express';
import * as settingsController from '../controllers/settingsController.js';
import { adminOperation, optionalAuthenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

import { validate } from '../middleware/validateResource.js';
import { updateSettingSchema } from '@crystaltides/shared';

// Get settings: uses optional auth to decide if we show full list or public whitelist
router.get('/', optionalAuthenticateToken, settingsController.getSettings);
router.get('/:key', optionalAuthenticateToken, settingsController.getSetting);

router.put(
  '/:key',
  ...adminOperation('settings.write'),
  validate(updateSettingSchema),
  settingsController.updateSetting,
);

export default router;

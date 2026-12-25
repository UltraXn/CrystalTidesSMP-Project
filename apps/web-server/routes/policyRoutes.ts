import express from 'express';
import * as policyController from '../controllers/policyController.js';
import { adminOperation } from '../middleware/authMiddleware.js';

const router = express.Router();

import { validate } from '../middleware/validateResource.js';
import { policySchemas } from '@crystaltides/shared';

// Get settings: uses optional auth to decide if we show full list or public whitelist
router.get('/', policyController.getPolicies);
router.get('/:slug', policyController.getPolicy);

// Admin routes
router.put(
  '/:slug',
  ...adminOperation('settings.write'),
  validate(policySchemas.updatePolicy),
  policyController.updatePolicy,
);

export default router;

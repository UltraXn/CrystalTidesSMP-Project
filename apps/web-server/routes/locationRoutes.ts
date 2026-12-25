import { Router } from 'express';
import * as locationController from '../controllers/locationController.js';
import { adminOperation } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateResource.js';
import { createLocationSchema, updateLocationSchema } from '@crystaltides/shared';

const router = Router();

// Public routes
router.get('/', locationController.getLocations);

// Admin routes
router.post(
  '/',
  ...adminOperation('news.manage'),
  validate(createLocationSchema),
  locationController.createLocation,
);
router.put(
  '/:id',
  ...adminOperation('news.manage'),
  validate(updateLocationSchema),
  locationController.updateLocation,
);
router.delete('/:id', ...adminOperation('news.manage'), locationController.deleteLocation);

export default router;

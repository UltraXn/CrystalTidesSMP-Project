import express from 'express';
import {
  testDonation,
  getDonations,
  createDonation,
  updateDonation,
  deleteDonation,
  getDonationStats,
} from '../controllers/donationController.js';
import { adminOperation } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateResource.js';
import { createDonationSchema, updateDonationSchema } from '@crystaltides/shared';

const router = express.Router();

router.use(...adminOperation('donations.manage'));

/**
 * @swagger
 * components:
 *   schemas:
 *     Donation:
 *       type: object
 *       required:
 *         - donor_name
 *         - amount
 *         - currency
 *         - source
 *       properties:
 *         id:
 *           type: integer
 *         donor_name:
 *           type: string
 *         amount:
 *           type: number
 *         currency:
 *           type: string
 *         message:
 *           type: string
 *         source:
 *           type: string
 *         status:
 *           type: string
 *         created_at:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /donations/test:
 *   post:
 *     summary: Probar trigger de donación (Admin)
 *     tags: [Donations]
 *     security:
 *       - bearerAuth: []
 */
router.post('/test', testDonation);

/**
 * @swagger
 * /donations:
 *   get:
 *     summary: Obtener historial de donaciones (Staff)
 *     tags: [Donations]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', getDonations);

/**
 * @swagger
 * /donations:
 *   post:
 *     summary: Registrar una nueva donación manualmente (Staff)
 *     tags: [Donations]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', validate(createDonationSchema), createDonation);

/**
 * @swagger
 * /donations/stats:
 *   get:
 *     summary: Obtener estadísticas de donaciones (Staff)
 *     tags: [Donations]
 *     security:
 *       - bearerAuth: []
 */
router.get('/stats', getDonationStats);

/**
 * @swagger
 * /donations/{id}:
 *   put:
 *     summary: Actualizar registro de donación (Staff)
 *     tags: [Donations]
 *     security:
 *       - bearerAuth: []
 */
router.put('/:id', validate(updateDonationSchema), updateDonation);

/**
 * @swagger
 * /donations/{id}:
 *   delete:
 *     summary: Eliminar registro de donación (Staff)
 *     tags: [Donations]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/:id', deleteDonation);

export default router;

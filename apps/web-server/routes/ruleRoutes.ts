import express from 'express';
import * as ruleController from '../controllers/ruleController.js';
import { adminOperation } from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Rules
 *   description: Normativas del servidor (Interactive Rules)
 */

/**
 * @swagger
 * /rules:
 *   get:
 *     summary: Obtener todas las reglas
 *     tags: [Rules]
 *     responses:
 *       200:
 *         description: Lista de reglas ordenadas
 */
import { validate } from '../middleware/validateResource.js';
import { ruleSchema, updateRuleSchema } from '@crystaltides/shared';

router.get('/', ruleController.getRules);

// Edited from the site settings, like the rest of the texts that bind players
router.post(
  '/',
  ...adminOperation('settings.write'),
  validate(ruleSchema),
  ruleController.createRule,
);
router.put(
  '/:id',
  ...adminOperation('settings.write'),
  validate(updateRuleSchema),
  ruleController.updateRule,
);
router.delete('/:id', ...adminOperation('settings.write'), ruleController.deleteRule);

export default router;

import express from 'express';
import * as userController from '../controllers/userController.js';
import {
  adminOperation,
  authenticateToken,
  optionalAuthenticateToken,
} from '../middleware/authMiddleware.js';
import { sensitiveActionLimiter } from '../middleware/rateLimitMiddleware.js';
import { validate } from '../middleware/validateResource.js';
import {
  updateUserMetadataSchema,
  updateUserRoleSchema,
  voteKarmaSchema,
  profileSchema,
} from '@crystaltides/shared';

const ROUTES = {
  ROOT: '/',
  STAFF: '/staff',
  PROFILE: '/profile/:username',
  PROFILE_FULL: '/profile/:username/full',
  ROLE: '/:id/role',
  METADATA: '/:id/metadata',
  KARMA: '/:id/karma',
} as const;

const router = express.Router();

const validateProfile = validate(profileSchema);

/**
 * @swagger
 * tags:
 *   name: Usuarios
 *   description: Gestión de usuarios web
 */

router.get(ROUTES.ROOT, ...adminOperation('users.read'), userController.getAllUsers);

router.get(ROUTES.STAFF, ...adminOperation('users.read'), userController.getStaffUsers);

/**
 * @swagger
 * /users/profile/{username}:
 *   get:
 *     summary: Obtener perfil público de un usuario
 *     tags: [Usuarios]
 *     parameters:
 *       - in: path
 *         name: username
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Datos del perfil público (skin, medallas, stats)
 *       404:
 *         description: Usuario no encontrado
 */
router.get(ROUTES.PROFILE, validateProfile, userController.getPublicProfile);

/**
 * @swagger
 * /users/profile/{username}/full:
 *   get:
 *     summary: Obtener perfil completo (Stats + Eco + Foro)
 *     tags: [Usuarios]
 *     parameters:
 *       - in: path
 *         name: username
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Perfil completo unificado
 *       404:
 *         description: Usuario no encontrado
 */
// optionalAuthenticateToken: wallet data is only exposed to the owner or to users.read
router.get(
  ROUTES.PROFILE_FULL,
  optionalAuthenticateToken,
  validateProfile,
  userController.getFullProfile,
);

router.patch(
  ROUTES.ROLE,
  ...adminOperation('roles.assign'),
  validate(updateUserRoleSchema),
  userController.updateUserRole,
);

router.patch(
  ROUTES.METADATA,
  ...adminOperation('rewards.manage'),
  validate(updateUserMetadataSchema),
  userController.updateUserMetadata,
);

router.post(
  ROUTES.KARMA,
  authenticateToken,
  sensitiveActionLimiter,
  validate(voteKarmaSchema),
  userController.giveKarma,
);

export default router;

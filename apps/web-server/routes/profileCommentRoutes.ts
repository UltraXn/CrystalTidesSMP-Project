import express from 'express';
import * as commentController from '../controllers/profileCommentController.js';
import { authenticateHumanSession, authenticateToken } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateResource.js';
import { postCommentSchema, getCommentsSchema, deleteCommentSchema } from '@crystaltides/shared';

const router = express.Router();

// Public: Get comments for a profile
router.get('/:profileId', validate(getCommentsSchema), commentController.getComments);

// Protected: Post a comment
router.post(
  '/:profileId',
  authenticateToken,
  validate(postCommentSchema),
  commentController.postComment,
);

// Protected: its author, the owner of the profile, or whoever moderates
router.delete(
  '/:id',
  authenticateHumanSession,
  validate(deleteCommentSchema),
  commentController.removeComment,
);

export default router;

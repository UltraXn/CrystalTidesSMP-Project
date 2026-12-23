import express from 'express';
import * as forumController from '../controllers/forumController.js';
import { authenticateHumanSession, authenticateToken } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateResource.js';
import {
  createThreadSchema,
  createPostSchema,
  updateThreadSchema,
  updatePostSchema,
} from '@crystaltides/shared';

const router = express.Router();

router.get('/stats', forumController.getStats);
router.get('/category/:categoryId', forumController.getThreads);
router.get('/user/:userId/threads', forumController.getUserThreads);
router.get('/thread/:id', forumController.getThread);
router.get('/thread/:id/full', forumController.getThreadFull); // Aggregated
router.get('/thread/:id/posts', forumController.getPosts);

// Authenticated routes
router.post(
  '/threads',
  authenticateToken,
  validate(createThreadSchema),
  forumController.createThread,
);
router.post(
  '/thread/:id/posts',
  authenticateToken,
  validate(createPostSchema),
  forumController.createPost,
);

// The author, or whoever moderates
router.put(
  '/thread/:id',
  authenticateHumanSession,
  validate(updateThreadSchema),
  forumController.updateThread,
);
router.delete('/thread/:id', authenticateHumanSession, forumController.deleteThread);
router.put(
  '/posts/:id',
  authenticateHumanSession,
  validate(updatePostSchema),
  forumController.updatePost,
);
router.delete('/posts/:id', authenticateHumanSession, forumController.deletePost);

export default router;

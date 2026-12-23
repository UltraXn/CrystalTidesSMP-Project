import { Request, Response } from 'express';
import * as commentService from '../services/profileCommentService.js';
import { sendSuccess, sendError } from '../utils/responseHandler.js';
import { ensureString } from '../utils/typeUtils.js';
import { sendAccessDenied } from '../middleware/authMiddleware.js';
import { auditOperation } from '../services/auditService.js';
import { authorize, missingFactor, NotOwnerError } from '../services/authorizationService.js';

export const getComments = async (req: Request, res: Response) => {
  try {
    const profileId = ensureString(req.params.profileId);
    const comments = await commentService.getCommentsByProfile(profileId);
    return sendSuccess(res, comments);
  } catch (error) {
    return sendError(res, error instanceof Error ? error.message : 'Error fetching comments');
  }
};

export const postComment = async (req: Request, res: Response) => {
  try {
    const profileId = ensureString(req.params.profileId);
    const { content } = req.body;
    const user = req.user;

    if (!user) return sendError(res, 'Unauthorized', 'UNAUTHORIZED', 401);
    if (!content) return sendError(res, 'Content is required', 'MISSING_FIELDS', 400);

    const comment = await commentService.createComment(profileId, user.id, content);
    return sendSuccess(res, comment, 'Comment posted');
  } catch (error) {
    return sendError(res, error instanceof Error ? error.message : 'Error posting comment');
  }
};

export const removeComment = async (req: Request, res: Response) => {
  try {
    const id = ensureString(req.params.id);
    const user = req.user;
    if (!user) return sendError(res, 'Unauthorized', 'UNAUTHORIZED', 401);

    await commentService.deleteComment(Number.parseInt(id, 10), {
      id: user.id,
      moderation: await authorize(req, 'moderation.manage'),
      onModerate: () => auditOperation(req, res, 'moderation.manage'),
    });
    return sendSuccess(res, null, 'Comment deleted');
  } catch (error) {
    if (error instanceof NotOwnerError) {
      const code = missingFactor(error.decision);
      return code ? sendAccessDenied(res, code) : sendError(res, error.message, 'FORBIDDEN', 403);
    }
    return sendError(res, error instanceof Error ? error.message : 'Error deleting comment');
  }
};

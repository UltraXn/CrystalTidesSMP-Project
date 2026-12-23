import type { Request, Response } from 'express';
import type { Permission } from '@crystaltides/shared';
import { getRequestId } from '../middleware/requestId.js';
import { getClientIp } from '../utils/clientIp.js';
import { createLog } from './logService.js';

enum AuditAction {
  LOGIN_SUCCESS = 'AUTH/LOGIN_SUCCESS',
  LOGIN_FAILURE = 'AUTH/LOGIN_FAILURE',
  UNAUTHORIZED_ACCESS = 'SECURITY/UNAUTHORIZED_ACCESS',
  FORBIDDEN_ACTION = 'SECURITY/FORBIDDEN_ACTION',
  ADMIN_ACTION = 'ADMIN/ACTION_EXECUTED',
  FILE_UPLOAD = 'ADMIN/FILE_UPLOADED',
  IDOR_ATTEMPT = 'SECURITY/IDOR_DETECTION',
  WHITELIST_CHANGE = 'SECURITY/WHITELIST_MODIFIED',
}

interface AuditEntry {
  userId?: string;
  username?: string;
  action: AuditAction;
  details: Record<string, unknown>;
  ip?: string;
}

/**
 * Logs a security event to the audit system.
 */
const logSecurityEvent = async ({ userId, username, action, details, ip }: AuditEntry) => {
  return await createLog({
    user_id: userId,
    username: username,
    action: action,
    details: {
      ...details,
      ip,
      timestamp: new Date().toISOString(),
    },
    source: 'security-auditor',
  });
};

/** Which request an entry is about. Without the query, which may carry private data. */
const describeRequest = (req: Request) => ({
  path: req.originalUrl.split('?')[0],
  method: req.method,
  requestId: req.res && getRequestId(req.res),
});

/**
 * Specifically logs authentication or authorization failures (401/403).
 */
export const logSecurityFailure = async (
  req: Request,
  reason: string,
  isForbidden: boolean = false,
) => {
  const user = req.user;
  return await logSecurityEvent({
    userId: user?.id,
    username: user?.username ?? 'Guest',
    action: isForbidden ? AuditAction.FORBIDDEN_ACTION : AuditAction.UNAUTHORIZED_ACCESS,
    details: {
      ...describeRequest(req),
      reason: reason,
      userAgent: req.get('user-agent') ?? 'Unknown',
    },
    ip: getClientIp(req),
  });
};

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const resultOf = (res: Response): 'ok' | 'failed' | 'aborted' => {
  if (!res.writableFinished) return 'aborted';
  return res.statusCode < 400 ? 'ok' : 'failed';
};

/**
 * Records a change made with `permission`: who, on what and how it ended. Never the body.
 * It waits for `close`, not `finish`: hanging up early must not hide the operation.
 */
export const auditOperation = (req: Request, res: Response, permission: Permission): void => {
  if (READ_METHODS.has(req.method)) return;
  const { user } = req;
  const details = { ...describeRequest(req), permission };
  const ip = getClientIp(req);

  res.once('close', () => {
    logSecurityEvent({
      userId: user?.id,
      username: user?.username,
      action: AuditAction.ADMIN_ACTION,
      details: { ...details, result: resultOf(res), status: res.statusCode },
      ip,
    }).catch(console.error);
  });
};

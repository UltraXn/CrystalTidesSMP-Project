import type { Request } from 'express';
import { PERMISSIONS, type Permission, type UserRole } from '@crystaltides/shared';
import { getActiveFactorId, verifyAdminToken } from './twoFactorService.js';
import { getRolePriority, isOwnerRole, normalizeRole } from '../utils/roleUtils.js';

export const ADMIN_2FA_COOKIE = 'admin_2fa_token';
const ADMIN_TOKEN_HEADER = 'x-admin-token';

const HELPER = ['panel.access', 'tickets.manage'] as const satisfies readonly Permission[];
const MODERATOR = [...HELPER, 'moderation.manage'] as const satisfies readonly Permission[];
const ADMIN = [
  ...MODERATOR,
  'news.manage',
  'users.read',
  'rewards.manage',
  'audit.read',
] as const satisfies readonly Permission[];
const DEVELOPER = [
  ...HELPER,
  'users.read',
  'audit.read',
  'settings.write',
  'console.execute',
] as const satisfies readonly Permission[];
const NONE: readonly Permission[] = [];

/** Matrix approved on 2026-12-22. A role missing here does not compile. */
const ROLE_PERMISSIONS: Readonly<Record<UserRole, readonly Permission[]>> = {
  user: NONE,
  donor: NONE,
  founder: NONE,
  helper: HELPER,
  staff: HELPER,
  mod: MODERATOR,
  moderator: MODERATOR,
  admin: ADMIN,
  developer: DEVELOPER,
  killuwu: PERMISSIONS,
  neroferno: PERMISSIONS,
  owner: PERMISSIONS,
};
const PERMISSIONS_BY_ROLE: ReadonlyMap<string, readonly Permission[]> = new Map(
  Object.entries(ROLE_PERMISSIONS),
);

/** Empty for unknown roles and for the bot. */
export const permissionsFor = (role?: string | null): readonly Permission[] =>
  PERMISSIONS_BY_ROLE.get(normalizeRole(role)) ?? NONE;

export type AccessDenial = 'INSUFFICIENT_PERMISSIONS' | '2FA_ENROLLMENT_REQUIRED' | '2FA_REQUIRED';

export type AccessDecision =
  | { granted: true; permission: Permission; expiresAt: string }
  | { granted: false; code: AccessDenial };

const denied = (code: AccessDenial): AccessDecision => ({ granted: false, code });

function readAdminToken(req: Request): string | null {
  const cookie: unknown = req.signedCookies?.[ADMIN_2FA_COOKIE];
  if (typeof cookie === 'string') return cookie;
  const header = req.headers[ADMIN_TOKEN_HEADER];
  return typeof header === 'string' ? header : null;
}

/**
 * Decides whether the caller may use `permission` right now: role, enrolled second factor
 * and an admin session of the same person, role, session and factor.
 *
 * Only accepts identities read in this request (`revalidated`). The 60 s cache of
 * `authenticateToken` may still hold a role that was already taken away.
 */
export async function authorize(req: Request, permission: Permission): Promise<AccessDecision> {
  const user = req.user;
  if (!user?.revalidated || !permissionsFor(user.role).includes(permission)) {
    return denied('INSUFFICIENT_PERMISSIONS');
  }

  const factorId = await getActiveFactorId(user.id);
  if (!factorId) return denied('2FA_ENROLLMENT_REQUIRED');

  const session = verifyAdminToken(readAdminToken(req));
  const isCurrent =
    session?.userId === user.id &&
    session.role === normalizeRole(user.role) &&
    session.sessionId === user.session_id &&
    session.factorId === factorId;

  return isCurrent
    ? { granted: true, permission, expiresAt: session.expiresAt }
    : denied('2FA_REQUIRED');
}

/** Like `authorize`, for actions that several permissions allow. */
export const authorizeAny = (
  req: Request,
  permissions: readonly Permission[],
): Promise<AccessDecision> => {
  const held = permissionsFor(req.user?.role);
  return authorize(
    req,
    permissions.find((permission) => held.includes(permission)) ?? permissions[0],
  );
};

/** The denial when the role is enough and only the second factor is missing. */
export const missingFactor = (decision: AccessDecision): AccessDenial | null =>
  decision.granted || decision.code === 'INSUFFICIENT_PERMISSIONS' ? null : decision.code;

/** The caller neither owns the resource nor may act on the ones of other people. */
export class NotOwnerError extends Error {
  constructor(
    message: string,
    readonly decision: AccessDecision,
  ) {
    super(message);
    this.name = 'NotOwnerError';
  }
}

interface RoleHolder {
  id: string;
  role?: string | null;
}

/** Why `actor` may not give `newRole` to `target`, or null when it may. */
export function roleChangeDenial(
  actor: RoleHolder,
  target: RoleHolder,
  newRole: string,
): string | null {
  // Also keeps the last owner: whoever assigns roles is an owner and stays one.
  if (actor.id === target.id) return 'No puedes cambiar tu propio rango';

  const actorPriority = getRolePriority(actor.role);
  if (getRolePriority(newRole) > actorPriority) {
    return 'No tienes permiso para asignar un rango superior al tuyo';
  }
  if (getRolePriority(target.role) >= actorPriority && !isOwnerRole(actor.role)) {
    return 'No puedes modificar a un usuario con igual o mayor autoridad';
  }
  return null;
}

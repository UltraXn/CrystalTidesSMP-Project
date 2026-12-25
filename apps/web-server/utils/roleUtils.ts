import type { UserRole } from '@crystaltides/shared';

/** Equivalent roles: any of them holds every permission. */
export const OWNER_ROLES: readonly string[] = ['owner', 'neroferno', 'killuwu'];

// Machine accounts (the Discord bot API key). Not a human role: it holds no permission,
// and the one route it may use grants it explicitly (bridgeRoutes).
export const SERVICE_ROLE = 'service';

export const normalizeRole = (role?: string | null): string => (role ?? '').trim().toLowerCase();

export const isOwnerRole = (role?: string | null): boolean =>
  OWNER_ROLES.includes(normalizeRole(role));

const ROLE_PRIORITY: Readonly<Record<UserRole, number>> = {
  neroferno: 100,
  owner: 100,
  killuwu: 100,
  developer: 90,
  admin: 80,
  moderator: 50,
  mod: 50,
  helper: 30,
  staff: 30,
  founder: 10,
  donor: 5,
  user: 0,
};
const PRIORITIES: ReadonlyMap<string, number> = new Map(Object.entries(ROLE_PRIORITY));

export const getRolePriority = (role?: string | null): number =>
  PRIORITIES.get(normalizeRole(role)) ?? 0;
